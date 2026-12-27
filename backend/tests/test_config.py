import pytest

from app.config import Settings


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_database_url_uses_psycopg3(scheme):
    settings = Settings(database_url=f"{scheme}://user:pw@host/name?sslmode=require")

    assert (
        settings.database_url
        == "postgresql+psycopg://user:pw@host/name?sslmode=require"
    )
