"""Playing the daily.

Everything that counts is decided here: which question is next, whether an answer is
right, and how long it took. The browser only says what the player clicked, and gets a
right answer after answering.
"""

from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import joinedload

from app.accounts import CurrentUser, MaybeUser, Text, same_site
from app.challenges import CHALLENGES, Challenge
from app.daily_sets import get_or_create_set
from app.db import DbSession
from app.models import Answer, Attempt, DailyQuestion, DailySet, Place, User

# Someone who started before midnight (UTC) can still finish for this long after it.
EXTRA_TIME = timedelta(minutes=15)


def find_challenge(challenge: str) -> Challenge:
    if challenge not in CHALLENGES:
        raise HTTPException(404, "This challenge doesn’t exist.")
    return CHALLENGES[challenge]


# The part of the address after /daily/, such as "classic".
ChosenChallenge = Annotated[Challenge, Depends(find_challenge)]

router = APIRouter(prefix="/api/daily/{challenge}", dependencies=[Depends(same_site)])
# For all the challenges together.
overview_router = APIRouter(prefix="/api/daily")


class QuestionOut(BaseModel):
    """A question as the player sees it. The answer is deliberately not here."""

    number: int
    kind: str
    place: str | None  # not for a flag question, where it is the answer
    flag: str | None  # only for a flag question
    options: list[str]  # none for the map


class ReviewOut(BaseModel):
    """A question of an attempt that has ended, with its answer."""

    number: int
    kind: str
    place: str
    flag: str
    choice: str | None  # None if it wasn't answered
    answer: str
    right: bool


class SummaryOut(BaseModel):
    """A challenge, and how the player is doing in it today."""

    slug: str
    name: str
    description: str
    kinds: list[str]  # of questions
    length: int
    day: date
    status: Literal["not started", "playing", "finished", "stopped"]
    score: int
    seconds: int  # so far, or in total


class DailyOut(SummaryOut):
    """All that the page of a challenge needs to draw itself."""

    question: QuestionOut | None  # only while playing
    review: list[ReviewOut]  # only when it has ended


class AnswerIn(BaseModel):
    # The day and the number say which question the player was looking at. Without them,
    # a click in an old tab could count for another question.
    day: date
    number: int
    choice: Text


class StopIn(BaseModel):
    day: date


class AnswerOut(BaseModel):
    right: bool
    answer: str
    daily: DailyOut


def now() -> datetime:
    return datetime.now(UTC)


def closing_time(day: date) -> datetime:
    """When the attempts of that day can't go on any longer."""
    return datetime.combine(day + timedelta(1), time(), UTC) + EXTRA_TIME


def seconds_between(start: datetime, end: datetime) -> int:
    return int((end - start).total_seconds())


def find_attempt(
    session: DbSession, user: User, challenge: Challenge, day: date, lock: bool = False
) -> Attempt | None:
    query = (
        select(Attempt)
        .join(DailySet)
        .where(Attempt.user_id == user.id)
        .where(DailySet.challenge == challenge.slug, DailySet.day == day)
    )
    if lock:
        # Until the next commit, any other request that wants this attempt has to wait.
        query = query.with_for_update(of=Attempt)
    else:
        # The answers in the same query. With a second one, another request could save
        # an answer in between, and the two would not fit together.
        query = query.options(joinedload(Attempt.answers))
    return session.scalars(query).unique().one_or_none()


def current_attempt(
    session: DbSession, user: User | None, challenge: Challenge, moment: datetime
) -> tuple[date, Attempt | None]:
    """The day the player can play now, and their attempt if they have started."""
    today = moment.date()
    if user is None:
        return today, None
    yesterday = today - timedelta(1)
    if moment < closing_time(yesterday):
        attempt = find_attempt(session, user, challenge, yesterday)
        if attempt and attempt.ended_at is None:
            return yesterday, attempt
    return today, find_attempt(session, user, challenge, today)


def summarise(
    challenge: Challenge, day: date, attempt: Attempt | None, moment: datetime
) -> SummaryOut:
    summary = SummaryOut(
        slug=challenge.slug,
        name=challenge.name,
        description=challenge.description,
        kinds=challenge.kinds,
        length=challenge.length,
        day=day,
        status="not started",
        score=0,
        seconds=0,
    )
    if attempt is None:
        return summary
    # The challenge may have changed since.
    summary.length = len(attempt.daily_set.questions)
    summary.score = attempt.score
    summary.seconds = seconds_between(attempt.started_at, attempt.ended_at or moment)
    if attempt.ended_at is None:
        summary.status = "playing"
    else:
        summary.status = "finished" if attempt.finished_at else "stopped"
    return summary


def describe(
    session: DbSession,
    challenge: Challenge,
    day: date,
    attempt: Attempt | None,
    moment: datetime,
) -> DailyOut:
    summary = summarise(challenge, day, attempt, moment)
    daily = DailyOut(**summary.model_dump(), question=None, review=[])
    if attempt and attempt.ended_at is None:
        daily.question = show(attempt.daily_set.questions[len(attempt.answers)])
    elif attempt:
        daily.review = review(session, attempt)
    return daily


def show(question: DailyQuestion) -> QuestionOut:
    is_flag = question.kind == "flag"
    return QuestionOut(
        number=question.position,
        kind=question.kind,
        place=None if is_flag else question.place.name,
        flag=question.place.flag if is_flag else None,
        options=question.options,
    )


def review(session: DbSession, attempt: Attempt) -> list[ReviewOut]:
    """Every question with its answer. Only for an attempt that can't go on."""
    given = {answer.question_id: answer for answer in attempt.answers}
    # On the map the player chose a code, which says little to a reader.
    codes = [answer.choice for answer in attempt.answers]
    query = select(Place.code, Place.name).where(Place.code.in_(codes))
    names = {code: name for code, name in session.execute(query)}

    questions = []
    for question in attempt.daily_set.questions:
        on_map = question.kind == "map"
        answer = given.get(question.id)
        choice = answer.choice if answer else None
        questions.append(
            ReviewOut(
                number=question.position,
                kind=question.kind,
                place=question.place.name,
                flag=question.place.flag,
                choice=names.get(choice) if on_map else choice,
                answer=question.place.name if on_map else question.answer,
                right=bool(answer and answer.is_right),
            )
        )
    return questions


def is_possible(session: DbSession, question: DailyQuestion, choice: str) -> bool:
    """Whether the page could have sent this. An empty one means "I don't know"."""
    if question.kind != "map":
        return choice in question.options
    known = select(Place.id).where(Place.code == choice)
    return choice == "" or session.scalar(known) is not None


def lock_open_attempt(
    session: DbSession, user: User, challenge: Challenge, day: date
) -> tuple[Attempt, datetime]:
    """The attempt, if it can still go on, and the time.

    Locked, so that two clicks at the same moment are handled one after the other.
    """
    attempt = find_attempt(session, user, challenge, day, lock=True)
    moment = now()
    if attempt is None:
        raise HTTPException(409, "You haven’t started this daily.")
    if attempt.ended_at is not None:
        raise HTTPException(409, "You have already finished this daily.")
    if moment >= closing_time(day):
        raise HTTPException(409, "This daily is over. There is a new one.")
    return attempt, moment


@overview_router.get("")
def overview(user: MaybeUser, session: DbSession) -> list[SummaryOut]:
    """Every challenge. A new one in challenges.py appears here by itself."""
    moment = now()
    return [
        summarise(challenge, *current_attempt(session, user, challenge, moment), moment)
        for challenge in CHALLENGES.values()
    ]


@router.get("")
def daily(challenge: ChosenChallenge, user: MaybeUser, session: DbSession) -> DailyOut:
    """Works without an account too, for the page that explains the daily."""
    moment = now()
    day, attempt = current_attempt(session, user, challenge, moment)
    return describe(session, challenge, day, attempt, moment)


@router.post("/start")
def start(
    challenge: ChosenChallenge, user: CurrentUser, session: DbSession
) -> DailyOut:
    """Start the clock. Starting again only returns the attempt there already is."""
    day, attempt = current_attempt(session, user, challenge, now())
    if attempt is None:
        daily_set = get_or_create_set(session, challenge, day)
        # The clock starts when the questions are ready. If two tabs start at the same
        # moment, the database refuses the second row and both get the first one.
        row = insert(Attempt).values(
            user_id=user.id, set_id=daily_set.id, started_at=now(), score=0
        )
        session.execute(row.on_conflict_do_nothing())
        session.commit()
        attempt = find_attempt(session, user, challenge, day)
    return describe(session, challenge, day, attempt, now())


@router.post("/answers")
def answer(
    data: AnswerIn, challenge: ChosenChallenge, user: CurrentUser, session: DbSession
) -> AnswerOut:
    attempt, moment = lock_open_attempt(session, user, challenge, data.day)
    question = attempt.daily_set.questions[len(attempt.answers)]
    if data.number != question.position:
        raise HTTPException(409, "You have already answered this question.")
    if not is_possible(session, question, data.choice):
        raise HTTPException(422, "Choose one of the options.")

    right = data.choice == question.answer
    attempt.answers.append(
        Answer(question_id=question.id, choice=data.choice, is_right=right)
    )
    attempt.score += right
    if len(attempt.answers) == len(attempt.daily_set.questions):
        attempt.finished_at = moment
    session.commit()
    return AnswerOut(
        right=right,
        answer=question.answer,
        daily=describe(session, challenge, data.day, attempt, moment),
    )


@router.post("/stop")
def stop(
    data: StopIn, challenge: ChosenChallenge, user: CurrentUser, session: DbSession
) -> DailyOut:
    """Give up. The player then sees the answers, so there is no way back."""
    attempt, moment = lock_open_attempt(session, user, challenge, data.day)
    attempt.stopped_at = moment
    session.commit()
    return describe(session, challenge, data.day, attempt, moment)
