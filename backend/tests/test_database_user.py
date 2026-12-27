import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ProgrammingError

from app.config import settings
from app.database_user import app_url, set_up
from app.db import engine


@pytest.fixture(scope="module")
def app_engine(migrated_database):
    url = app_url(make_url(settings.database_url))
    # Twice, because it runs at every start.
    for _ in range(2):
        with engine.begin() as connection:
            set_up(connection, url.password)
    app_engine = create_engine(url)
    yield app_engine
    app_engine.dispose()


def test_the_app_can_read_places(app_engine):
    with app_engine.connect() as connection:
        assert connection.scalar(text("SELECT current_user")) == "atlas_app"
        connection.execute(
            text("SELECT * FROM places JOIN place_names ON true LIMIT 1")
        )


@pytest.mark.parametrize(
    "statement",
    [
        "CREATE TABLE extra (id int)",
        "ALTER TABLE places ADD COLUMN extra int",
        "DROP TABLE place_names",
        "DELETE FROM places",
        "UPDATE place_names SET name = 'x'",
        "SELECT * FROM alembic_version",
        "DELETE FROM users",
        "TRUNCATE sessions",
        "UPDATE daily_questions SET answer = 'x'",
        "UPDATE answers SET is_right = true",
        "DELETE FROM attempts",
        "CREATE ROLE another",
        "SET ROLE atlas",
    ],
)
def test_the_app_can_do_nothing_else(app_engine, statement):
    refused = pytest.raises(ProgrammingError, match="permission denied|must be owner")
    with app_engine.connect() as connection, refused:
        connection.execute(text(statement))


def test_the_password_does_not_show_the_owners():
    url = make_url("postgresql://owner:secret@host/name")

    assert "secret" not in app_url(url).render_as_string(hide_password=False)
    assert app_url(url) == app_url(url)
    assert app_url(url) != app_url(url.set(password="other"))
