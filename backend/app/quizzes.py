"""The quizzes: listing, playing, scoring, and making your own.

The browser gets the answers when a quiz is opened, so that it can accept each one as it
is typed. The server keeps the time and counts the answers itself, but someone who knows
how can still cheat here. Only the daily is protected against that.
"""

import secrets
import unicodedata
from datetime import datetime, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, joinedload

from app import daily
from app.accounts import CurrentUser, MaybeUser, same_site
from app.config import settings
from app.db import DbSession
from app.languages import DEFAULT, ChosenLanguage
from app.leaderboard import SHOWN, RowOut
from app.limits import Limiter
from app.models import Difficulty, Place, PlaceName, Quiz, QuizScore, User
from app.recipes import Named, Recipe, solve

MOST_QUIZZES = 50  # for one person
MOST_LISTED = 300

# How far over the time a game may go, because the page looks at its clock now and then.
GRACE = timedelta(seconds=15)
# Nobody types faster than this.
FASTEST = timedelta(seconds=0.4)

# For one person: creating, changing and deleting quizzes.
changes = Limiter(most=30, seconds=10 * 60)

router = APIRouter(prefix="/api/quizzes", dependencies=[Depends(same_site)])


class BestOut(BaseModel):
    found: int
    seconds: int


class QuizOut(BaseModel):
    slug: str
    title: str
    language: str
    seconds: int
    answers: int  # how many there are
    answer: str
    clue: str
    difficulty: Difficulty
    # Who made it. Nobody for ours.
    author: str | None
    # The address of their profile. Only for players with an account, who can open it.
    author_id: int | None
    is_public: bool
    mine: bool
    can_delete: bool
    # Your best result, if you have one, and when you last played it.
    best: BestOut | None
    last_played: datetime | None
    plays: int  # by everybody


class QuizDetailOut(QuizOut):
    recipe: Recipe
    codes: list[str]  # the right answers


class QuizIn(BaseModel):
    title: Annotated[str, Field(max_length=500)]
    seconds: Annotated[int, Field(ge=30, le=3600)]
    is_public: bool
    difficulty: Difficulty = "medium"
    recipe: Recipe


class GameOut(BaseModel):
    # To send back at the end. Nothing if the result won't be kept: without an account,
    # or without the clock.
    game: str | None


class FinishIn(BaseModel):
    game: Annotated[str, Field(max_length=100)]
    found: Annotated[list[Annotated[str, Field(max_length=10)]], Field(max_length=300)]
    # How long it took, as the page saw it. The result can arrive much later: the server
    # may have been asleep, or the page closed. It can't be longer than what we measured.
    seconds: Annotated[int, Field(ge=0)] | None = None


class FinishOut(BaseModel):
    # False when the time doesn't add up: too long, or faster than anyone can type.
    counted: bool
    found: int
    seconds: int
    record: bool  # better than your best one before
    best: BestOut | None


class QuizLeaderboardOut(BaseModel):
    players: int
    rows: list[RowOut]


def places_in(session: Session, language: str) -> list[Named]:
    query = select(Place, PlaceName).join(PlaceName)
    rows = session.execute(query.where(PlaceName.language == language))
    return [(place, name) for place, name in rows]


def is_admin(user: User | None) -> bool:
    return bool(user and settings.admin_username == user.username)


def find_quiz(session: Session, slug: str, user: User | None) -> Quiz:
    query = select(Quiz).options(joinedload(Quiz.owner)).where(Quiz.slug == slug)
    # Postgres refuses some signs, such as \0. No address of ours has them.
    quiz = session.scalar(query) if slug.isprintable() else None
    # The same answer for one that is private, so nobody can find out that it exists.
    hidden = quiz and not quiz.is_public and not (user and quiz.owner_id == user.id)
    if quiz is None or hidden:
        raise HTTPException(404, "This quiz doesn’t exist.")
    return quiz


def language_of(quiz: Quiz, language: str) -> str:
    """The language it is played in: the one of the page if it can, or else its own."""
    if language in quiz.titles:
        return language
    return next(iter(quiz.titles), DEFAULT)


def describe(
    quiz: Quiz,
    language: str,
    codes: list[str],
    user: User | None,
    score: QuizScore | None,
) -> dict[str, Any]:
    mine = user is not None and quiz.owner_id == user.id
    return {
        "slug": quiz.slug,
        "title": quiz.titles[language],
        "language": language,
        "seconds": quiz.seconds,
        "answers": len(codes),
        "answer": quiz.recipe["answer"],
        "clue": quiz.recipe["clue"],
        "difficulty": quiz.difficulty,
        "author": quiz.owner.display_name if quiz.owner else None,
        "author_id": quiz.owner_id if user else None,
        "is_public": quiz.is_public,
        "mine": mine,
        "can_delete": mine or (is_admin(user) and quiz.owner_id is not None),
        "best": best_of(score),
        "last_played": score.played_at if score else None,
        "plays": quiz.plays,
    }


def best_of(score: QuizScore | None) -> BestOut | None:
    if score is None or score.found is None or score.seconds is None:
        return None
    return BestOut(found=score.found, seconds=score.seconds)


def clear_results(session: Session, quiz: Quiz) -> None:
    """It is another quiz now, so the old results can't be compared."""
    nothing = {"game": None, "started_at": None, "found": None, "seconds": None}
    query = update(QuizScore).where(QuizScore.quiz_id == quiz.id)
    session.execute(query.values(**nothing))


def detail(
    session: Session, quiz: Quiz, language: str, user: User | None
) -> QuizDetailOut:
    language = language_of(quiz, language)
    recipe = Recipe.model_validate(quiz.recipe)
    codes = solve(recipe, places_in(session, language))
    score = session.get(QuizScore, (quiz.id, user.id)) if user else None
    about = describe(quiz, language, codes, user, score)
    return QuizDetailOut(**about, recipe=recipe, codes=codes)


@router.get("")
def list_quizzes(
    session: DbSession, user: MaybeUser, language: ChosenLanguage
) -> list[QuizOut]:
    """Ours first, then the players', the newest first."""
    query = (
        select(Quiz, QuizScore)
        .options(joinedload(Quiz.owner))
        .outerjoin(
            QuizScore,
            (QuizScore.quiz_id == Quiz.id)
            & (QuizScore.user_id == (user.id if user else None)),
        )
        .where(Quiz.titles.has_key(language))
        .where(or_(Quiz.is_public, Quiz.owner_id == (user.id if user else None)))
        .order_by(Quiz.owner_id.is_not(None), Quiz.created_at.desc(), Quiz.id)
        .limit(MOST_LISTED)
    )
    places = places_in(session, language)
    listed = []
    for quiz, score in session.execute(query):
        codes = solve(Recipe.model_validate(quiz.recipe), places)
        about = describe(quiz, language, codes, user, score)
        listed.append(QuizOut(**about))
    return listed


@router.get("/{slug}")
def get_quiz(
    slug: str, session: DbSession, user: MaybeUser, language: ChosenLanguage
) -> QuizDetailOut:
    return detail(session, find_quiz(session, slug, user), language, user)


# ---------- Playing ----------


@router.post("/{slug}/start")
def start(
    slug: str, session: DbSession, user: MaybeUser, timed: bool = True
) -> GameOut:
    quiz = find_quiz(session, slug, user)
    game = None
    if user:
        now = daily.now()
        row: dict[str, Any] = {"played_at": now}
        if timed:
            game = secrets.token_urlsafe(12)
            row |= {"game": game, "started_at": now}
        statement = insert(QuizScore).values(quiz_id=quiz.id, user_id=user.id, **row)
        keys = ["quiz_id", "user_id"]
        session.execute(statement.on_conflict_do_update(index_elements=keys, set_=row))
    # Added up by the database, so that two games at the same moment count as two.
    more = update(Quiz).where(Quiz.id == quiz.id).values(plays=Quiz.plays + 1)
    session.execute(more)
    session.commit()
    return GameOut(game=game)


@router.post("/{slug}/finish")
def finish(
    slug: str,
    data: FinishIn,
    session: DbSession,
    user: CurrentUser,
    language: ChosenLanguage,
) -> FinishOut:
    quiz = find_quiz(session, slug, user)
    # Locked, so that sending it twice at once counts it once.
    score = session.get(QuizScore, (quiz.id, user.id), with_for_update=True)
    if score is None or score.started_at is None or score.game != data.game:
        raise HTTPException(409, "You have started this quiz again somewhere else.")

    recipe = Recipe.model_validate(quiz.recipe)
    codes = solve(recipe, places_in(session, language_of(quiz, language)))
    found = len(set(codes) & set(data.found))
    taken: timedelta = daily.now() - score.started_at
    if data.seconds is not None:
        # The page rounds down, so it may have been almost a second more.
        taken = min(taken, timedelta(seconds=data.seconds + 0.999))
    limit = timedelta(seconds=quiz.seconds)
    seconds = int(min(taken, limit).total_seconds())
    counted = found > 0 and FASTEST * found <= taken <= limit + GRACE

    before = best_of(score)
    # More answers win. With the same ones, less time.
    record = counted and (
        before is None or (found, -seconds) > (before.found, -before.seconds)
    )
    if record:
        score.found, score.seconds = found, seconds
    score.game = score.started_at = None
    best = best_of(score)
    session.commit()
    return FinishOut(
        counted=counted, found=found, seconds=seconds, record=record, best=best
    )


@router.get("/{slug}/leaderboard")
def quiz_leaderboard(
    slug: str, session: DbSession, user: MaybeUser
) -> QuizLeaderboardOut:
    """The best result of each player, of all time."""
    quiz = find_quiz(session, slug, user)
    # rank() gives 1, 2, 2, 4 when two players are equal.
    order = (QuizScore.found.desc(), QuizScore.seconds)
    ranking = (
        select(
            func.rank().over(order_by=order).label("place"),
            User.id.label("user_id"),
            User.display_name.label("name"),
            QuizScore.found,
            QuizScore.seconds,
            func.count().over().label("players"),
        )
        .join(User, User.id == QuizScore.user_id)
        .where(QuizScore.quiz_id == quiz.id, QuizScore.found.is_not(None))
        .subquery()
    )
    your_id = user.id if user else None
    query = (
        select(ranking)
        .where(or_(ranking.c.place <= SHOWN, ranking.c.user_id == your_id))
        .order_by(ranking.c.place, func.lower(ranking.c.name))
    )
    rows = session.execute(query).all()
    return QuizLeaderboardOut(
        players=rows[0].players if rows else 0,
        rows=[
            RowOut(
                place=row.place,
                player=row.user_id if user else None,
                name=row.name,
                score=row.found,
                seconds=row.seconds,
                you=row.user_id == your_id,
            )
            for row in rows
        ],
    )


# ---------- Making your own ----------


def may_change(user: User) -> None:
    if changes.use(str(user.id)):
        raise HTTPException(429, "Too many changes. Try again in a few minutes.")


def valid_title(title: str) -> str:
    # Also turns several spaces into one, and removes line breaks.
    title = " ".join(unicodedata.normalize("NFKC", title).split())
    # Invisible signs could hide text or turn it around.
    strange = any(unicodedata.category(letter)[0] == "C" for letter in title)
    if strange or not 3 <= len(title) <= 60 or not any(map(str.isalnum, title)):
        raise HTTPException(422, "The title needs 3 to 60 characters.")
    return title


def valid_answers(session: Session, recipe: Recipe, language: str) -> list[str]:
    places = places_in(session, language)
    if set(recipe.picked or []) - {place.code for place, _ in places}:
        raise HTTPException(422, "Some fields are missing or not valid.")
    codes = solve(recipe, places)
    if not codes:
        raise HTTPException(422, "No place fits, so there is nothing to answer.")
    return codes


def own_quiz(session: Session, slug: str, user: User) -> Quiz:
    quiz = find_quiz(session, slug, user)
    if quiz.owner_id != user.id:
        raise HTTPException(403, "This quiz isn’t yours.")
    return quiz


@router.post("/preview")
def preview(
    recipe: Recipe, session: DbSession, _: CurrentUser, language: ChosenLanguage
) -> list[str]:
    """The answers of a recipe that isn't saved. None is fine here: it is being made."""
    return solve(recipe, places_in(session, language))


@router.post("", status_code=201)
def create(
    data: QuizIn, session: DbSession, user: CurrentUser, language: ChosenLanguage
) -> QuizDetailOut:
    may_change(user)
    own = select(func.count()).select_from(Quiz).where(Quiz.owner_id == user.id)
    if (session.scalar(own) or 0) >= MOST_QUIZZES:
        raise HTTPException(409, "You can have at most 50 quizzes. Delete one first.")
    title = valid_title(data.title)
    valid_answers(session, data.recipe, language)
    quiz = Quiz(
        slug=secrets.token_hex(6),
        owner=user,
        titles={language: title},
        recipe=data.recipe.model_dump(),
        seconds=data.seconds,
        is_public=data.is_public,
        difficulty=data.difficulty,
    )
    session.add(quiz)
    session.commit()
    return detail(session, quiz, language, user)


@router.put("/{slug}")
def change(
    slug: str,
    data: QuizIn,
    session: DbSession,
    user: CurrentUser,
    language: ChosenLanguage,
) -> QuizDetailOut:
    quiz = own_quiz(session, slug, user)
    may_change(user)
    # It stays in the language it was made in, whatever the page is in now.
    language = language_of(quiz, language)
    title = valid_title(data.title)
    valid_answers(session, data.recipe, language)
    recipe = data.recipe.model_dump()
    if (quiz.recipe, quiz.seconds) != (recipe, data.seconds):
        clear_results(session, quiz)
    quiz.titles, quiz.recipe = {language: title}, recipe
    quiz.seconds, quiz.is_public = data.seconds, data.is_public
    # Only an opinion about the same quiz, so it doesn't clear the results.
    quiz.difficulty = data.difficulty
    session.commit()
    return detail(session, quiz, language, user)


@router.delete("/{slug}", status_code=204)
def remove(slug: str, session: DbSession, user: CurrentUser) -> None:
    quiz = find_quiz(session, slug, user)
    if quiz.owner_id is None or (quiz.owner_id != user.id and not is_admin(user)):
        raise HTTPException(403, "This quiz isn’t yours.")
    may_change(user)
    session.delete(quiz)
    session.commit()
