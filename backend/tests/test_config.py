import pytest
from pydantic import ValidationError

from app.config import Settings


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_database_url_uses_psycopg3(scheme):
    settings = Settings(database_url=f"{scheme}://user:pw@host/name?sslmode=require")

    assert (
        settings.database_url
        == "postgresql+psycopg://user:pw@host/name?sslmode=require"
    )


def test_settings_typed_by_hand():
    def sign_up(value):
        return Settings(database_url="postgresql://host/name", sign_up=value).sign_up

    assert [sign_up(text) for text in ("", " Open ", "closed")] == [
        "invite",
        "open",
        "closed",
    ]
    # Better not to start than to guess who may come in.
    with pytest.raises(ValidationError):
        sign_up("opne")
