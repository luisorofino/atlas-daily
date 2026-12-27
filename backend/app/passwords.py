"""Storing and checking passwords and recovery codes."""

import secrets
import unicodedata
from threading import Semaphore

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from zxcvbn import zxcvbn

# The messages below and their translations have these numbers too.
SHORTEST = 10
LONGEST = 128

# A hash can't be turned back into the password. Argon2 is also slow and needs a lot of
# memory on purpose: someone who steals the database can only try a few guesses at a
# time. These are the numbers OWASP recommends as a minimum.
hasher = PasswordHasher(time_cost=2, memory_cost=19 * 1024, parallelism=1)
# Our server is small, so only two at a time.
turns = Semaphore(2)


def _clean(password: str) -> str:
    # The same "é" can be typed in two ways. This makes them equal.
    return unicodedata.normalize("NFKC", password)


def hash_password(password: str) -> str:
    with turns:
        return hasher.hash(_clean(password))


# Compared with when the username doesn't exist.
NOBODY = hash_password(secrets.token_urlsafe())


def is_right(stored: str | None, password: str) -> bool:
    """Whether this is the password of the stored hash.

    Without a stored hash it does the same work and says no. Otherwise the quick answer
    would tell that the username doesn't exist.
    """
    try:
        with turns:
            hasher.verify(stored or NOBODY, _clean(password))
    except VerificationError, InvalidHashError:
        return False
    return stored is not None


def problem_with(password: str, *names: str) -> str | None:
    """Why this password can't be used, or None. The names are easy guesses too."""
    if len(password) < SHORTEST:
        return "The password needs at least 10 characters."
    if len(password) > LONGEST:
        return "The password can have at most 128 characters."
    # zxcvbn knows common passwords, words, names, dates and keyboard patterns, and
    # estimates how many guesses are needed. 3 of 4 means "safe if the hash is slow".
    # It reads at most 72 characters.
    guess = zxcvbn(_clean(password)[:72], user_inputs=[*names, "atlas", "atlasdaily"])
    if guess["score"] < 3:
        return "This password is easy to guess. Try three or four random words."
    return None


# Without letters and numbers that look alike: 0 and O, 1, I and L.
CODE_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


def new_recovery_code() -> str:
    """Such as "7KQM-X2RD-9HTB-C4WN-PF8V-3YGA". Far too many to guess."""
    parts = ("".join(secrets.choice(CODE_LETTERS) for _ in range(4)) for _ in range(6))
    return "-".join(parts)


def clean_code(code: str) -> str:
    """The code as it is stored, however it was typed."""
    return "".join(letter for letter in code.upper() if letter in CODE_LETTERS)
