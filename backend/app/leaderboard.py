"""The ranking of one day of a challenge. Anyone can see it, without an account."""

from datetime import date

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Integer, func, or_, select

from app import daily
from app.accounts import MaybeUser
from app.db import DbSession
from app.models import Attempt, DailySet, User

# The best ones. A player further down also sees their own row.
SHOWN = 100

router = APIRouter(prefix="/api/daily/{challenge}")


class RowOut(BaseModel):
    """Only what other players may know: never the username."""

    place: int
    # The address of their profile. Only for players with an account, who can open it.
    player: int | None
    name: str
    score: int
    seconds: int
    you: bool


class LeaderboardOut(BaseModel):
    day: date
    players: int
    rows: list[RowOut]


@router.get("/leaderboard")
def leaderboard(
    challenge: daily.ChosenChallenge,
    user: MaybeUser,
    session: DbSession,
    day: date | None = None,
) -> LeaderboardOut:
    day = day or daily.now().date()
    # Whole seconds, as people see them: the same score and time shares a place.
    taken = func.extract("epoch", Attempt.finished_at - Attempt.started_at)
    seconds = func.floor(taken).cast(Integer)
    # rank() gives 1, 2, 2, 4 when two players are equal.
    place = func.rank().over(order_by=(Attempt.score.desc(), seconds))
    ranking = (
        select(
            place.label("place"),
            User.id.label("user_id"),
            User.display_name.label("name"),
            Attempt.score,
            seconds.label("seconds"),
            func.count().over().label("players"),
        )
        .join(Attempt.daily_set)
        .join(User, User.id == Attempt.user_id)
        .where(DailySet.challenge == challenge.slug, DailySet.day == day)
        .where(Attempt.finished_at.is_not(None))
        .subquery()
    )
    your_id = user.id if user else None
    query = (
        select(ranking)
        .where(or_(ranking.c.place <= SHOWN, ranking.c.user_id == your_id))
        .order_by(ranking.c.place, func.lower(ranking.c.name))
    )
    found = session.execute(query).all()
    rows = [
        RowOut(
            place=row.place,
            player=row.user_id if user else None,
            name=row.name,
            score=row.score,
            seconds=row.seconds,
            you=row.user_id == your_id,
        )
        for row in found
    ]
    return LeaderboardOut(day=day, players=found[0].players if found else 0, rows=rows)
