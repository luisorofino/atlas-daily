from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app import accounts, limits
from app.config import settings
from app.db import SessionLocal, engine, get_session
from app.load_places import load_capitals, load_places, read_places
from app.main import app
from app.models import DailySet, Place


@pytest.fixture(autouse=True)
def no_requests_yet():
    """The tests share one visitor, who would otherwise reach the limit."""
    for limiter in (limits.requests, accounts.guesses, accounts.heavy_work):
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
    load_capitals(session, data)
    return {place.code: place for place in session.scalars(select(Place))}


@pytest.fixture
def real_places(migrated_database):
    """Saved for real, for tests that need two connections."""
    data = read_places()
    with SessionLocal.begin() as session:
        load_places(session, data)
        load_capitals(session, data)
    yield
    with SessionLocal.begin() as session:
        session.execute(delete(DailySet))
        session.execute(delete(Place))
