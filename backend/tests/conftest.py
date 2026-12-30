from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app import accounts, daily, limits, quizzes
from app.config import settings
from app.db import SessionLocal, engine, get_session
from app.load_places import load_names, load_places, read_names, read_places
from app.main import app
from app.models import DailyQuestion, DailySet, Place
from app.questions import answer_texts
from tests.player import Player


@pytest.fixture(autouse=True)
def no_requests_yet():
    """The tests share one visitor, who would otherwise reach the limit."""
    for limiter in (
        limits.requests,
        accounts.guesses,
        accounts.heavy_work,
        accounts.sign_ups,
        accounts.one_visitor,
        quizzes.changes,
    ):
        limiter.clear()


@pytest.fixture(scope="session")
def migrated_database():
    """Create the tables once, so the tests also work on a new, empty database."""
    command.upgrade(Config(Path(__file__).parent.parent / "alembic.ini"), "head")


@pytest.fixture
def session(migrated_database):
    """A session on an empty places table. Everything is undone after the test."""
    with engine.connect() as connection:
        transaction = connection.begin()
        # A commit inside the test only closes a savepoint, not this transaction.
        with Session(connection, join_transaction_mode="create_savepoint") as session:
            session.execute(delete(Place))
            yield session
        transaction.rollback()


@pytest.fixture
def browser(session, monkeypatch):
    """Makes browsers, each with its own cookies, that share one database."""
    monkeypatch.setattr(settings, "invite_code", "come in")
    app.dependency_overrides[get_session] = lambda: session
    # https, because the cookie is only sent over an encrypted connection.
    yield lambda: TestClient(app, base_url="https://testserver")
    app.dependency_overrides.clear()


@pytest.fixture
def places(session):
    """The real places, by code."""
    data = read_places()
    load_places(session, data)
    load_names(session, read_names())
    return {place.code: place for place in session.scalars(select(Place))}


@pytest.fixture
def real_places(migrated_database):
    """Saved for real, for tests that need two connections."""
    data = read_places()
    with SessionLocal.begin() as session:
        load_places(session, data)
        load_names(session, read_names())
    yield
    with SessionLocal.begin() as session:
        session.execute(delete(DailySet))
        session.execute(delete(Place))


NOON = datetime(2027, 1, 3, 12, tzinfo=UTC)


class Clock:
    """The time the server believes it is."""

    def __init__(self):
        self.time = NOON

    def __call__(self):
        return self.time

    def set(self, day, hour, minute, second=0):
        self.time = datetime(2027, 1, day, hour, minute, second, tzinfo=UTC)

    def wait(self, seconds):
        self.time += timedelta(seconds=seconds)


@pytest.fixture
def clock(monkeypatch):
    clock = Clock()
    monkeypatch.setattr(daily, "now", clock)
    return clock


@pytest.fixture
def player(browser, places, clock):
    """Signs up players."""

    def sign_up(name="ana"):
        new = Player()
        new.sign_up(name)
        return new

    return sign_up


@pytest.fixture
def right_answers(session):
    """The answers of the day a player is at, which they can't see."""

    def find(state, language="en"):
        day = date.fromisoformat(state["day"])
        query = select(DailyQuestion).join(DailySet).where(DailySet.day == day)
        questions = session.scalars(query.order_by(DailyQuestion.position))
        return [
            answer_texts(question.kind, question.place.names[language])[0]
            for question in questions
        ]

    return find
