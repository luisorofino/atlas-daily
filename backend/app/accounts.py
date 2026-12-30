"""Accounts: signing up, logging in and out, and changing them.

Logging in gives the browser a cookie with a long random key. Each request sends it back,
and the sessions table says whose key it is.
"""

import hashlib
import re
import secrets
import unicodedata
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError

from app.config import settings
from app.db import DbSession
from app.languages import LANGUAGES, message
from app.limits import Limiter, visitor
from app.models import LoginSession, User
from app.passwords import (
    clean_code,
    hash_password,
    is_right,
    new_recovery_code,
    problem_with,
)

# "__Host-" makes the browser insist on an encrypted connection and on this exact site.
COOKIE = "__Host-session"
SESSION_LENGTH = timedelta(days=30)

# Guesses for one username. Doesn't depend on the visitor's address, which can be faked.
guesses = Limiter(most=10, seconds=15 * 60)
# Checking a password is heavy work, so there is also a limit for everyone together.
heavy_work = Limiter(most=60, seconds=60)
# Apart from the one above, so that a flood of sign-ups doesn't stop people from logging in.
sign_ups = Limiter(most=30, seconds=60)
# For one visitor, in each of the two above. Much lower than those, so that one computer
# can't use up what is for everyone. Enough for several people who share a connection.
one_visitor = Limiter(most=10, seconds=60)
# Accounts that are really created, by everyone together. Counted in the database, because
# the limits above start again whenever the free server has slept.
MOST_NEW = 20
NEW_WITHIN = timedelta(hours=1)


def same_site(sec_fetch_site: Annotated[str | None, Header()] = None) -> None:
    """Refuse requests that another website makes a visitor's browser send.

    Browsers add this header themselves, and pages can't change it. The cookie isn't sent
    in that case either, so this is a second lock on the same door.
    """
    if sec_fetch_site not in (None, "same-origin", "none"):
        raise HTTPException(403, "This request came from another site.")


router = APIRouter(prefix="/api", dependencies=[Depends(same_site)])

# Long enough for anything reasonable. The exact rules give clearer messages below.
Text = Annotated[str, Field(max_length=500)]


class AccountOut(BaseModel):
    id: int  # the address of their profile
    username: str
    display_name: str
    language: str | None  # empty until they choose one


class NewAccountOut(AccountOut):
    """The only moment the recovery code is ever shown."""

    recovery_code: str

    @classmethod
    def of(cls, user: User, code: str) -> NewAccountOut:
        account = {name: getattr(user, name) for name in AccountOut.model_fields}
        return cls(**account, recovery_code=code)


class SignUpOut(BaseModel):
    """Who can create an account now, so that the page shows the right form."""

    mode: Literal["open", "invite", "closed"]


class SignUp(BaseModel):
    invite: Text = ""  # only needed in the mode "invite"
    username: Text
    display_name: Text
    password: Text


class LogIn(BaseModel):
    username: Text
    password: Text


class Recover(BaseModel):
    username: Text
    recovery_code: Text
    password: Text


class ChangeName(BaseModel):
    display_name: Text


class ChangeLanguage(BaseModel):
    language: Text


class ChangePassword(BaseModel):
    current: Text
    password: Text


class DeleteAccount(BaseModel):
    password: Text


def clean_username(username: str) -> str:
    return username.replace("\0", "").strip().lower()  # Postgres refuses \0


def valid_username(username: str) -> str:
    username = clean_username(username)
    if not re.fullmatch(r"[a-z0-9._-]{3,30}", username):
        raise HTTPException(
            422,
            "The username needs 3 to 30 characters: letters without accents, numbers, "
            "dots, hyphens or underscores.",
        )
    return username


def is_latin(letter: str) -> bool:
    """Whether it is a letter such as "a", "ñ" or "ø".

    Other alphabets have letters that look the same as ours, or like nothing at all.
    With them, someone could copy another player's name on the leaderboard.
    """
    return letter.isalpha() and unicodedata.name(letter, "").startswith("LATIN ")


def valid_display_name(name: str, username: str) -> str:
    # Also turns several spaces into one.
    name = " ".join(unicodedata.normalize("NFKC", name).split())
    allowed = all(is_latin(letter) or letter in "0123456789 ._-'’" for letter in name)
    if not (2 <= len(name) <= 24 and allowed and any(map(str.isalnum, name))):
        raise HTTPException(
            422,
            "The display name needs 2 to 24 characters: letters, numbers or spaces.",
        )
    if name.lower() == username:
        raise HTTPException(
            422,
            "Choose a display name that is different from your username, which should "
            "stay private.",
        )
    return name


def check_password(password: str, *names: str) -> None:
    if problem := problem_with(password, *names):
        raise HTTPException(422, problem)


def limit(limiter: Limiter, key: str) -> None:
    if wait := limiter.use(key):
        minutes = -(-wait // 60)  # rounded up
        raise HTTPException(
            429,
            "Too many attempts. Try again in a minute."
            if minutes == 1
            else message(
                "Too many attempts. Try again in {minutes} minutes.", minutes=minutes
            ),
            headers={"Retry-After": str(wait)},
        )


Visitor = Annotated[str, Depends(visitor)]


def limit_for_all(limiter: Limiter, name: str, address: str) -> None:
    """Count a try of this visitor, and then of everyone together.

    In that order: a visitor who has to wait must not use up the tries of the others.
    """
    limit(one_visitor, f"{name} {address}")
    limit(limiter, "everyone")


def key_hash(key: str) -> str:
    """What the database keeps of a session key, so that a copy of it opens nothing.

    A quick hash is enough here: unlike a password, a long random key can't be guessed.
    """
    return hashlib.sha256(key.encode()).hexdigest()


def start_session(session: DbSession, response: Response, user: User) -> None:
    """Save everything and log the user in."""
    now = datetime.now(UTC)
    session.execute(delete(LoginSession).where(LoginSession.expires_at <= now))
    key = secrets.token_urlsafe(32)
    session.add(
        LoginSession(
            key_hash=key_hash(key), user_id=user.id, expires_at=now + SESSION_LENGTH
        )
    )
    session.commit()
    response.set_cookie(
        COOKIE,
        key,
        max_age=int(SESSION_LENGTH.total_seconds()),
        secure=True,  # only over an encrypted connection
        httponly=True,  # scripts in the page can't read it
        samesite="strict",  # not sent when another site makes the request
    )


SessionKey = Annotated[str | None, Cookie(alias=COOKIE)]


def find_user(session: DbSession, key: SessionKey = None) -> User | None:
    if not key:
        return None  # without asking the database, so that it can keep sleeping
    query = (
        select(User)
        .join(LoginSession)
        .where(LoginSession.key_hash == key_hash(key))
        .where(LoginSession.expires_at > datetime.now(UTC))
    )
    return session.scalar(query)


def lock_if_same(session: DbSession, user: User, field: str, checked: str) -> bool:
    """Lock the user until the next commit. False if the field changed since we read it.

    Checking a password takes a moment. If the user is recovering the account in that
    same moment, someone with the old password must not get in after all.
    """
    session.refresh(user, with_for_update=True)
    return getattr(user, field) == checked


MaybeUser = Annotated[User | None, Depends(find_user)]


def require_user(user: MaybeUser) -> User:
    if user is None:
        raise HTTPException(401, "Log in first.")
    return user


CurrentUser = Annotated[User, Depends(require_user)]


def is_admin(user: User | None) -> bool:
    return bool(user and settings.admin_username == user.username)


def save_new_name(session: DbSession) -> None:
    """Send the changes to the database, which refuses names that are taken.

    Asking first whether a name is free wouldn't be enough: two people could ask at the
    same time and both be told yes.
    """
    try:
        session.flush()
    except IntegrityError as error:
        session.rollback()
        # Both names are unique, so the message has to say which one it was.
        rule = error.orig.diag.constraint_name
        if rule == "uq_users_display_name":
            raise HTTPException(409, "That display name is taken.") from None
        raise HTTPException(409, "That username is taken.") from None


def delete_user(session: DbSession, user: User) -> None:
    """Delete an account and all that is theirs. There is no way back.

    The database deletes their sessions, results and quizzes along with the user, because
    those tables say ondelete="CASCADE".
    """
    session.execute(delete(User).where(User.id == user.id))
    session.commit()


def sign_up_mode() -> Literal["open", "invite", "closed"]:
    if settings.sign_up == "invite" and not settings.invite_code:
        return "closed"  # nobody could have the right code
    return settings.sign_up


@router.get("/auth/signup")
def can_sign_up() -> SignUpOut:
    return SignUpOut(mode=sign_up_mode())


def limit_new_accounts(session: DbSession) -> None:
    since = datetime.now(UTC) - NEW_WITHIN
    query = select(func.count()).select_from(User).where(User.created_at > since)
    if (session.scalar(query) or 0) >= MOST_NEW:
        raise HTTPException(429, "Too many new accounts right now. Try again later.")


@router.post("/auth/signup", status_code=201)
def sign_up(
    data: SignUp, session: DbSession, response: Response, address: Visitor
) -> NewAccountOut:
    mode = sign_up_mode()
    if mode == "closed":
        raise HTTPException(403, "Sign-up is closed for now.")
    limit_for_all(sign_ups, "sign-up", address)
    if mode == "invite":
        # compare_digest takes the same time however much of the code is right.
        given, right = data.invite.strip().encode(), settings.invite_code.encode()
        if not secrets.compare_digest(given, right):
            raise HTTPException(403, "That invite code isn’t right.")

    username = valid_username(data.username)
    display_name = valid_display_name(data.display_name, username)
    check_password(data.password, username, display_name)
    limit_new_accounts(session)
    code = new_recovery_code()
    user = User(
        username=username,
        display_name=display_name,
        password_hash=hash_password(data.password),
        recovery_hash=hash_password(clean_code(code)),
    )
    if username == settings.admin_username:
        # If that account doesn't exist, whoever creates it would become the admin. Only
        # checked here, where the database refuses any other name that is taken: sooner,
        # the answer or its speed would give away which name is the admin's.
        raise HTTPException(409, "That username is taken.")
    session.add(user)
    save_new_name(session)
    start_session(session, response, user)
    return NewAccountOut.of(user, code)


@router.post("/auth/login", response_model=AccountOut)
def log_in(
    data: LogIn, session: DbSession, response: Response, address: Visitor
) -> User:
    username = clean_username(data.username)
    limit_for_all(heavy_work, "password", address)
    limit(guesses, username)
    user = session.scalar(select(User).where(User.username == username))
    stored = user.password_hash if user else None
    right = is_right(stored, data.password)
    if not (user and right and lock_if_same(session, user, "password_hash", stored)):
        # Doesn't say which of the two was wrong, to not reveal who has an account.
        raise HTTPException(401, "The username or the password is wrong.")
    guesses.forget(username)
    start_session(session, response, user)
    return user


@router.post("/auth/recover")
def recover(
    data: Recover, session: DbSession, response: Response, address: Visitor
) -> NewAccountOut:
    """Set a new password with the recovery code, which is then replaced."""
    username = clean_username(data.username)
    limit_for_all(heavy_work, "password", address)
    # Counted apart from passwords: someone who forgot theirs has often tried a few.
    limit(guesses, f"code of {username}")
    wrong = HTTPException(401, "The username or the recovery code is wrong.")
    user = session.scalar(select(User).where(User.username == username))
    stored = user.recovery_hash if user else None
    if not is_right(stored, clean_code(data.recovery_code)) or user is None:
        raise wrong
    check_password(data.password, user.username, user.display_name)
    code = new_recovery_code()
    password_hash = hash_password(data.password)
    recovery_hash = hash_password(clean_code(code))
    # The slow work is done. This also stops one code from being used twice at once.
    if not lock_if_same(session, user, "recovery_hash", stored):
        raise wrong

    guesses.forget(username)
    guesses.forget(f"code of {username}")
    user.password_hash = password_hash
    user.recovery_hash = recovery_hash
    # Whoever was logged in, perhaps with a stolen password, is out.
    session.execute(delete(LoginSession).where(LoginSession.user_id == user.id))
    start_session(session, response, user)
    return NewAccountOut.of(user, code)


def forget_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")


@router.post("/auth/logout", status_code=204)
def log_out(session: DbSession, response: Response, key: SessionKey = None) -> None:
    if key:
        # Deleted here too, not only in the browser: a copy of the key stops working.
        query = delete(LoginSession).where(LoginSession.key_hash == key_hash(key))
        session.execute(query)
        session.commit()
    forget_cookie(response)


@router.get("/me", response_model=AccountOut | None)
def me(user: MaybeUser) -> User | None:
    """Who is logged in, or null. Being logged out is normal here, not an error."""
    return user


@router.patch("/me", response_model=AccountOut)
def change_name(data: ChangeName, user: CurrentUser, session: DbSession) -> User:
    user.display_name = valid_display_name(data.display_name, user.username)
    save_new_name(session)
    session.commit()
    return user


@router.put("/me/language", response_model=AccountOut)
def change_language(
    data: ChangeLanguage, user: CurrentUser, session: DbSession
) -> User:
    if data.language not in LANGUAGES:
        raise HTTPException(422, "Some fields are missing or not valid.")
    user.language = data.language
    session.commit()
    return user


@router.post("/me/password", status_code=204)
def change_password(
    data: ChangePassword,
    user: CurrentUser,
    session: DbSession,
    response: Response,
    address: Visitor,
) -> None:
    limit_for_all(heavy_work, "password", address)
    limit(guesses, user.username)
    wrong = HTTPException(403, "The current password is wrong.")
    stored = user.password_hash
    if not is_right(stored, data.current):
        raise wrong
    check_password(data.password, user.username, user.display_name)
    password_hash = hash_password(data.password)
    if not lock_if_same(session, user, "password_hash", stored):
        raise wrong
    guesses.forget(user.username)
    user.password_hash = password_hash
    # Every other device has to log in again. This one gets a new session.
    session.execute(delete(LoginSession).where(LoginSession.user_id == user.id))
    start_session(session, response, user)


@router.post("/me/delete", status_code=204)
def delete_account(
    data: DeleteAccount,
    user: CurrentUser,
    session: DbSession,
    response: Response,
    address: Visitor,
) -> None:
    """Asks for the password again: someone else may be at a computer left open."""
    limit_for_all(heavy_work, "password", address)
    limit(guesses, user.username)
    wrong = HTTPException(403, "The password is wrong.")
    stored = user.password_hash
    if not is_right(stored, data.password):
        raise wrong
    if not lock_if_same(session, user, "password_hash", stored):
        raise wrong
    guesses.forget(user.username)
    delete_user(session, user)
    forget_cookie(response)
