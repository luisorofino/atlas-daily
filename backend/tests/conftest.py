from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app import accounts, limits
from app.db import engine
from app.models import Place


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
