"""A player's past days, and their streak."""

from datetime import date, timedelta

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import daily
from app.accounts import CurrentUser
from app.challenges import Challenge
from app.db import DbSession
from app.models import Attempt, DailyQuestion, DailySet, User

DAYS_SHOWN = 30

router = APIRouter(prefix="/api/daily/{challenge}")


class DayOut(BaseModel):
    day: date
    score: int
    length: int  # how many questions that day had
    seconds: int | None  # None if it was never finished


class HistoryOut(BaseModel):
    streak: int
    best_streak: int
    days: list[DayOut]  # newest first


def streaks(finished: set[date], playable: date) -> tuple[int, int]:
    """The current streak and the longest one ever.

    `playable` is the day that can be played now. Not having finished it yet doesn't end
    the streak, because there is still time.
    """
    one_day = timedelta(1)
    longest = run = 0
    previous = None
    for day in sorted(finished):
        run = run + 1 if previous and day - previous == one_day else 1
        longest = max(longest, run)
        previous = day
    alive = previous is not None and previous >= playable - one_day
    return (run if alive else 0), longest


def streaks_of(
    session: Session, user: User, challenge: Challenge, finished: set[date]
) -> tuple[int, int]:
    """Worked out each time instead of kept as a number, so it can't become wrong."""
    playable, current = daily.current_attempt(session, user, challenge, daily.now())
    if current and current.stopped_at:
        # Today can't be finished any more, so it no longer keeps the streak alive.
        playable += timedelta(1)
    return streaks(finished, playable)


@router.get("/history")
def history(
    challenge: daily.ChosenChallenge, user: CurrentUser, session: DbSession
) -> HistoryOut:
    length = (
        select(func.count())
        .where(DailyQuestion.set_id == DailySet.id)
        .correlate(DailySet)
        .scalar_subquery()
    )
    query = (
        select(DailySet.day, Attempt, length)
        .join(Attempt.daily_set)
        .where(Attempt.user_id == user.id, DailySet.challenge == challenge.slug)
        .order_by(DailySet.day.desc())
    )
    attempts = session.execute(query).all()
    finished = {day for day, attempt, _ in attempts if attempt.finished_at}
    streak, best_streak = streaks_of(session, user, challenge, finished)
    days = [
        DayOut(
            day=day,
            score=attempt.score,
            length=length,
            seconds=attempt.finished_at
            and daily.seconds_between(attempt.started_at, attempt.finished_at),
        )
        for day, attempt, length in attempts[:DAYS_SHOWN]
    ]
    return HistoryOut(streak=streak, best_streak=best_streak, days=days)
