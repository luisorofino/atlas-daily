"""The profile of a player, which every other player can see.

It only reads, and only what is already saved. Whatever changes an account is in
accounts.py, and there it is always the account of whoever is logged in: no address takes
the number of another player. So nobody can change somebody else's, except the admin, who
has separate addresses in admin.py.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import Integer, func, select
from sqlalchemy.orm import Session

from app.accounts import CurrentUser, is_admin
from app.challenges import CHALLENGES, Challenge
from app.db import DbSession
from app.history import streaks_of
from app.languages import ChosenLanguage
from app.models import Attempt, DailySet, Quiz, QuizScore, User
from app.quizzes import places_in
from app.recipes import Recipe, solve

RESULTS_SHOWN = 10
# The largest number that fits in the column. Postgres refuses to compare a larger one.
LARGEST_ID = 2**31 - 1

router = APIRouter(prefix="/api/players")


class BestDayOut(BaseModel):
    score: int
    seconds: int


class DailyStatsOut(BaseModel):
    """How they do in one challenge. Only the days they finished count."""

    slug: str
    name: str
    length: int  # how many questions it has
    days: int
    streak: int
    best_streak: int
    average: float | None  # right answers a day
    best: BestDayOut | None


class QuizResultOut(BaseModel):
    slug: str
    title: str
    found: int
    answers: int  # how many there are
    seconds: int
    place: int  # in its high scores


class MadeQuizOut(BaseModel):
    slug: str
    title: str


class PlayerOut(BaseModel):
    """Only what other players may know: never the username, or a private quiz."""

    name: str
    you: bool
    can_manage: bool  # you are the admin, and this is somebody else
    dailies: list[DailyStatsOut]
    quizzes: int  # in how many they have a result
    results: list[QuizResultOut]  # the best ones
    made: list[MadeQuizOut]


def daily_stats(
    session: Session, player: User, challenge: Challenge, language: str
) -> DailyStatsOut:
    taken = func.extract("epoch", Attempt.finished_at - Attempt.started_at)
    query = (
        select(DailySet.day, Attempt.score, func.floor(taken).cast(Integer))
        .join(Attempt.daily_set)
        .where(Attempt.user_id == player.id, DailySet.challenge == challenge.slug)
        .where(Attempt.finished_at.is_not(None))
    )
    finished = [(day, score, seconds) for day, score, seconds in session.execute(query)]
    days = {day for day, _, _ in finished}
    streak, best_streak = streaks_of(session, player, challenge, days)
    best = average = None
    if finished:
        average = sum(score for _, score, _ in finished) / len(finished)
        # More right answers win. With the same ones, less time.
        _, score, seconds = min(finished, key=lambda one: (-one[1], one[2]))
        best = BestDayOut(score=score, seconds=seconds)
    return DailyStatsOut(
        slug=challenge.slug,
        name=challenge.name[language],
        length=challenge.length,
        days=len(finished),
        streak=streak,
        best_streak=best_streak,
        average=average,
        best=best,
    )


def quiz_results(
    session: Session, player: User, language: str
) -> tuple[int, list[QuizResultOut]]:
    """In how many quizzes they have a result, and the best: the highest places first."""
    # rank() gives 1, 2, 2, 4 when two players are equal, as in the high scores.
    order = (QuizScore.found.desc(), QuizScore.seconds)
    ranking = (
        select(
            QuizScore,
            func.rank()
            .over(partition_by=QuizScore.quiz_id, order_by=order)
            .label("place"),
            func.count().over(partition_by=QuizScore.quiz_id).label("players"),
        )
        .where(QuizScore.found.is_not(None))
        .subquery()
    )
    query = (
        select(Quiz, ranking.c.found, ranking.c.seconds, ranking.c.place)
        .join(ranking, ranking.c.quiz_id == Quiz.id)
        .where(ranking.c.user_id == player.id)
        .where(Quiz.is_public, Quiz.titles.has_key(language))
        # The first of many players is worth more than the first of one.
        .order_by(ranking.c.place, ranking.c.players.desc(), Quiz.id)
    )
    rows = session.execute(query).all()
    places = places_in(session, language) if rows else []
    results = [
        QuizResultOut(
            slug=quiz.slug,
            title=quiz.titles[language],
            found=found,
            answers=len(solve(Recipe.model_validate(quiz.recipe), places)),
            seconds=seconds,
            place=place,
        )
        for quiz, found, seconds, place in rows[:RESULTS_SHOWN]
    ]
    return len(rows), results


def find_player(session: Session, player_id: int) -> User:
    player = session.get(User, player_id) if 0 < player_id <= LARGEST_ID else None
    if player is None:
        raise HTTPException(404, "This player doesn’t exist.")
    return player


@router.get("/{player_id}")
def get_player(
    player_id: int, user: CurrentUser, session: DbSession, language: ChosenLanguage
) -> PlayerOut:
    player = find_player(session, player_id)
    quizzes, results = quiz_results(session, player, language)
    made = (
        select(Quiz)
        .where(Quiz.owner_id == player.id)
        .where(Quiz.is_public, Quiz.titles.has_key(language))
        .order_by(Quiz.created_at.desc(), Quiz.id)
    )
    return PlayerOut(
        name=player.display_name,
        you=player.id == user.id,
        can_manage=is_admin(user) and player.id != user.id,
        dailies=[
            daily_stats(session, player, challenge, language)
            for challenge in CHALLENGES.values()
        ],
        quizzes=quizzes,
        results=results,
        made=[
            MadeQuizOut(slug=quiz.slug, title=quiz.titles[language])
            for quiz in session.scalars(made)
        ],
    )
