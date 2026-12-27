import time
from datetime import date, timedelta
from random import Random
from threading import Thread

import pytest
from sqlalchemy import delete, func, select

from app.challenges import CHALLENGES, Challenge, Part
from app.daily_sets import get_or_create_set
from app.db import SessionLocal
from app.load_places import load_capitals, load_places, read_places
from app.models import DailyQuestion, DailySet, Place
from app.questions import SIMILAR, answer_key, make_options

DAY = date(2027, 1, 3)
CLASSIC = CHALLENGES["classic"]


@pytest.fixture
def places(session):
    """The real places, by code."""
    data = read_places()
    load_places(session, data)
    load_capitals(session, data)
    return {place.code: place for place in session.scalars(select(Place))}


def test_a_set_has_the_questions_of_the_challenge(session, places):
    questions = get_or_create_set(session, CLASSIC, DAY).questions

    assert [question.position for question in questions] == list(range(1, 11))
    assert sorted(question.kind for question in questions) == (
        ["capital"] * 5 + ["flag"] * 5
    )
    assert len({question.place_id for question in questions}) == 10
    for question in questions:
        assert question.place.category == "sovereign"
        assert len(set(question.options)) == 4
        assert question.answer in question.options


def test_asking_again_gives_the_same_set(session, places):
    first = get_or_create_set(session, CLASSIC, DAY)

    assert get_or_create_set(session, CLASSIC, DAY).id == first.id
    assert get_or_create_set(session, CLASSIC, DAY + timedelta(1)).id != first.id
    assert session.scalar(select(func.count()).select_from(DailyQuestion)) == 20


def test_nothing_repeats_within_30_days(session, places):
    seen: dict[tuple[str, int], date] = {}
    for number in range(45):
        day = DAY + timedelta(number)
        for question in get_or_create_set(session, CLASSIC, day, Random(1)).questions:
            key = (question.kind, question.place_id)
            assert key not in seen or day - seen[key] > timedelta(30)
            seen[key] = day


def test_other_challenges_only_need_a_description(session, places, monkeypatch):
    """Few places, so they have to repeat: those from longest ago come first."""
    hard = Challenge(
        slug="hard",
        name="Hard",
        description="",
        parts=(
            Part("flag", 2, ("unrecognised",)),
            Part("capital", 2, ("unrecognised", "dependency")),
        ),
    )
    classic = get_or_create_set(session, CLASSIC, DAY)
    flags = []
    for number in range(8):
        daily = get_or_create_set(session, hard, DAY + timedelta(number))
        assert daily.id != classic.id
        assert len(daily.questions) == 4
        assert all(q.place.category != "sovereign" for q in daily.questions)
        flags += [q.place_id for q in daily.questions if q.kind == "flag"]

    # There are 8 of them, so 4 days ask about each one once.
    assert len(set(flags[:8])) == 8
    assert len(set(flags[8:])) == 8


def test_a_challenge_with_too_few_places_is_refused(session, places):
    parts = (Part("flag", 9, ("unrecognised",)),)
    impossible = Challenge("impossible", "Impossible", "", parts)

    with pytest.raises(RuntimeError, match="Not enough places"):
        get_or_create_set(session, impossible, DAY)


def test_the_options_are_fair(places):
    """Every question the daily can ask, several times."""
    pool = [place for place in places.values() if place.category == "sovereign"]
    by_name = {place.name: place for place in pool}
    random = Random(7)
    for place in pool:
        for _ in range(10):
            options = make_options("flag", place, pool, random)
            codes = {by_name[option].code for option in options}
            assert len(options) == 4
            assert place.code in codes
            for group in SIMILAR["alike_flags"]:
                assert place.code not in group or codes & set(group) == {place.code}

            if place.ask_capital_daily:
                options = make_options("capital", place, pool, random)
                keys = {answer_key(option) for option in options}
                assert len(keys) == 4
                # Only the first capital, never another one that is right as well.
                right = {answer_key(capital) for capital in place.capitals}
                assert keys & right == {answer_key(place.capitals[0])}


def test_disputed_capitals_are_not_offered(places):
    pool = list(places.values())
    for number in range(50):
        options = make_options("capital", places["CY"], pool, Random(number))
        assert places["XNC"].capitals[0] not in options


@pytest.mark.parametrize(
    ("text", "key"),
    [
        ("George Town", "georgetown"),
        ("São Tomé & Príncipe", "saotomeandprincipe"),
        ("The Bahamas", "bahamas"),
        ("Saint Lucia", "stlucia"),
    ],
)
def test_answer_key(text, key):
    assert answer_key(text) == key


@pytest.fixture
def real_places(migrated_database):
    """Saved for real, because the next test needs two connections."""
    data = read_places()
    with SessionLocal.begin() as session:
        load_places(session, data)
        load_capitals(session, data)
    yield
    with SessionLocal.begin() as session:
        session.execute(delete(DailySet))
        session.execute(delete(Place))


def test_two_players_at_the_same_moment_get_one_set(real_places):
    got = {}

    def play(name):
        with SessionLocal.begin() as session:
            daily = get_or_create_set(session, CLASSIC, DAY)
            got[name] = [question.id for question in daily.questions]

    with SessionLocal() as first:
        mine = [q.id for q in get_or_create_set(first, CLASSIC, DAY).questions]
        second = Thread(target=play, args=("second",))
        second.start()
        time.sleep(0.5)
        # The first hasn't saved yet, so the second one has to wait.
        assert "second" not in got
        first.commit()
        second.join(timeout=5)

    assert got["second"] == mine
    with SessionLocal() as session:
        assert session.scalar(select(func.count()).select_from(DailySet)) == 1
