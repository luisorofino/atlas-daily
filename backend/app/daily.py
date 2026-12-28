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
from app.languages import ChosenLanguage
from app.models import Answer, Attempt, DailyQuestion, DailySet, Place, PlaceName, User
from app.questions import answer_texts
from app.spelling import is_right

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
    place: str | None  # not when it is the answer
    flag: str | None  # only for a flag question
    shape: str | None  # only for a shape question
    options: list[str]  # none for the map, or to type
    typed: bool  # whether the player has to type the answer


class ReviewOut(BaseModel):
    """A question of an attempt that has ended, with its answer."""

    number: int
    kind: str
    place: str
    flag: str
    shape: str | None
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
    challenge: Challenge,
    language: str,
    day: date,
    attempt: Attempt | None,
    moment: datetime,
) -> SummaryOut:
    summary = SummaryOut(
        slug=challenge.slug,
        name=challenge.name[language],
        description=challenge.description[language],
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
    language: str,
    day: date,
    attempt: Attempt | None,
    moment: datetime,
) -> DailyOut:
    summary = summarise(challenge, language, day, attempt, moment)
    daily = DailyOut(**summary.model_dump(), question=None, review=[])
    if attempt and attempt.ended_at is None:
        question = attempt.daily_set.questions[len(attempt.answers)]
        daily.question = show(question, read_names(session, language))
    elif attempt:
        daily.review = review(attempt, read_names(session, language))
    return daily


# The words about each place in one language, by code.
Names = dict[str, PlaceName]


def read_names(session: DbSession, language: str) -> Names:
    query = select(Place.code, PlaceName).join(PlaceName)
    query = query.where(PlaceName.language == language)
    return {code: words for code, words in session.execute(query)}


def in_words(kind: str, code: str, names: Names) -> str:
    """What the player reads for an option or an answer in the database."""
    return answer_texts(kind, names[code])[0]


def is_typed(question: DailyQuestion) -> bool:
    return not question.options and question.kind != "map"


def show(question: DailyQuestion, names: Names) -> QuestionOut:
    kind, place = question.kind, question.place
    return QuestionOut(
        number=question.position,
        kind=kind,
        place=None if kind in ("flag", "shape") else names[place.code].name,
        flag=place.flag if kind == "flag" else None,
        shape=place.shape if kind == "shape" else None,
        options=[in_words(kind, code, names) for code in question.options],
        typed=is_typed(question),
    )


def review(attempt: Attempt, names: Names) -> list[ReviewOut]:
    """Every question with its answer. Only for an attempt that can't go on."""
    given = {answer.question_id: answer for answer in attempt.answers}
    questions = []
    for question in attempt.daily_set.questions:
        kind = question.kind
        answer = given.get(question.id)
        # An empty choice is "I don't know".
        choice = answer.choice if answer else ""
        if choice and not is_typed(question):
            choice = in_words(kind, choice, names)
        questions.append(
            ReviewOut(
                number=question.position,
                kind=kind,
                place=names[question.place.code].name,
                flag=question.place.flag,
                shape=question.place.shape,
                choice=choice or None,
                answer=in_words(kind, question.answer, names),
                right=bool(answer and answer.is_right),
            )
        )
    return questions


def find_choice(question: DailyQuestion, choice: str, names: Names) -> str | None:
    """What to save for the player's choice, or None if the page can't have sent it."""
    if question.kind == "map":
        # The page sends the code of the place, or nothing for "I don't know".
        return choice if choice == "" or choice in names else None
    if is_typed(question):
        # Whatever it says, without invisible signs, some of which Postgres refuses.
        return "".join(c for c in choice if c.isprintable()).strip()
    # Otherwise it sends the words, in the language of the player. No two options read
    # the same in any language.
    options = question.options
    return next(
        (o for o in options if in_words(question.kind, o, names) == choice), None
    )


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
def overview(
    user: MaybeUser, session: DbSession, language: ChosenLanguage
) -> list[SummaryOut]:
    """Every challenge. A new one in challenges.py appears here by itself."""
    moment = now()
    return [
        summarise(
            challenge,
            language,
            *current_attempt(session, user, challenge, moment),
            moment,
        )
        for challenge in CHALLENGES.values()
    ]


@router.get("")
def daily(
    challenge: ChosenChallenge,
    user: MaybeUser,
    session: DbSession,
    language: ChosenLanguage,
) -> DailyOut:
    """Works without an account too, for the page that explains the daily."""
    moment = now()
    day, attempt = current_attempt(session, user, challenge, moment)
    return describe(session, challenge, language, day, attempt, moment)


@router.post("/start")
def start(
    challenge: ChosenChallenge,
    user: CurrentUser,
    session: DbSession,
    language: ChosenLanguage,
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
    return describe(session, challenge, language, day, attempt, now())


@router.post("/answers")
def answer(
    data: AnswerIn,
    challenge: ChosenChallenge,
    user: CurrentUser,
    session: DbSession,
    language: ChosenLanguage,
) -> AnswerOut:
    attempt, moment = lock_open_attempt(session, user, challenge, data.day)
    question = attempt.daily_set.questions[len(attempt.answers)]
    if data.number != question.position:
        raise HTTPException(409, "You have already answered this question.")
    names = read_names(session, language)
    choice = find_choice(question, data.choice, names)
    if choice is None:
        raise HTTPException(422, "Choose one of the options.")

    right = (
        is_right(question.kind, names[question.answer], choice)
        if is_typed(question)
        else choice == question.answer
    )
    attempt.answers.append(
        Answer(question_id=question.id, choice=choice, is_right=right)
    )
    attempt.score += right
    if len(attempt.answers) == len(attempt.daily_set.questions):
        attempt.finished_at = moment
    session.commit()
    return AnswerOut(
        right=right,
        # The page needs the code to mark the place on the map.
        answer=question.answer
        if question.kind == "map"
        else in_words(question.kind, question.answer, names),
        daily=describe(session, challenge, language, data.day, attempt, moment),
    )


@router.post("/stop")
def stop(
    data: StopIn,
    challenge: ChosenChallenge,
    user: CurrentUser,
    session: DbSession,
    language: ChosenLanguage,
) -> DailyOut:
    """Give up. The player then sees the answers, so there is no way back."""
    attempt, moment = lock_open_attempt(session, user, challenge, data.day)
    attempt.stopped_at = moment
    session.commit()
    return describe(session, challenge, language, data.day, attempt, moment)
