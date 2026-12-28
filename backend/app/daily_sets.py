"""The questions of each day. The first player of the day makes the server choose them."""

from datetime import date, timedelta
from random import Random, SystemRandom

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, selectinload

from app.challenges import Challenge, Part
from app.models import DailyQuestion, DailySet, Place
from app.questions import can_ask, make_options

# A place isn't asked about again in the same way for this long.
NO_REPEATS = timedelta(days=30)


def last_asked(
    session: Session, challenge: Challenge, kind: str, day: date
) -> dict[int, date]:
    """When each place was last asked about, for those asked about recently."""
    query = (
        select(DailyQuestion.place_id, func.max(DailySet.day))
        .join(DailySet)
        .where(DailySet.challenge == challenge.slug, DailyQuestion.kind == kind)
        .where(DailySet.day >= day - NO_REPEATS)
        .group_by(DailyQuestion.place_id)
    )
    return {place_id: asked_on for place_id, asked_on in session.execute(query)}


def choose_places(
    part: Part, places: list[Place], asked: dict[int, date], random: Random
) -> list[Place]:
    allowed = [place for place in places if can_ask(part.kind, place)]
    random.shuffle(allowed)
    # First those not asked about recently, in random order. A challenge with few places
    # runs out of them, and then the one asked about longest ago comes next.
    allowed.sort(key=lambda place: asked.get(place.id, date.min))
    return allowed[: part.count]


def make_questions(
    session: Session, challenge: Challenge, day: date, random: Random
) -> list[DailyQuestion]:
    query = select(Place).options(selectinload(Place.names)).order_by(Place.id)
    places = session.scalars(query).all()

    questions = []
    used: set[int] = set()  # no place twice in one day
    for part in challenge.parts:
        pool = [place for place in places if place.category in part.categories]
        free = [place for place in pool if place.id not in used]
        asked = last_asked(session, challenge, part.kind, day)
        for place in choose_places(part, free, asked, random):
            used.add(place.id)
            questions.append(
                DailyQuestion(
                    kind=part.kind,
                    place_id=place.id,
                    options=[]
                    if part.typed
                    else make_options(part.kind, place, pool, random),
                    answer=place.code,
                )
            )
    if len(questions) != challenge.length:
        raise RuntimeError(f"Not enough places for the challenge {challenge.slug}")

    random.shuffle(questions)
    for position, question in enumerate(questions, start=1):
        question.position = position
    return questions


def get_or_create_set(
    session: Session,
    challenge: Challenge,
    day: date,
    # Not the usual Random, whose next numbers can be worked out from earlier ones.
    random: Random = SystemRandom(),  # noqa: B008
) -> DailySet:
    """The set of that day. The caller has to commit."""
    query = select(DailySet).where(
        DailySet.challenge == challenge.slug, DailySet.day == day
    )
    if found := session.scalar(query):
        return found

    # Two players can get here at the same moment. The database lets only one of them
    # add the row. The other one waits here until the first has saved everything, adds
    # nothing, and reads the first one's set below.
    new = insert(DailySet).values(challenge=challenge.slug, day=day)
    new = new.on_conflict_do_nothing().returning(DailySet.id)
    set_id = session.scalar(new)
    if set_id is not None:
        for question in make_questions(session, challenge, day, random):
            question.set_id = set_id
            session.add(question)
        session.flush()
    return session.scalars(query).one()
