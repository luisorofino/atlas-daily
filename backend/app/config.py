"""Settings, read from environment variables."""

from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str
    # The page to try the API by hand. Laptop only: it loads scripts from another site.
    api_docs: bool = False
    # Who can create an account: anyone, those with the invite code, or nobody.
    sign_up: Literal["open", "invite", "closed"] = "invite"
    invite_code: str = ""
    # The account that may delete quizzes, and rename or delete players. Without one,
    # nobody can.
    admin_username: str = ""

    @field_validator("sign_up", mode="before")
    @classmethod
    def forgive_spaces_and_capitals(cls, sign_up: str) -> str:
        """They are typed by hand. Left empty is the same as not there."""
        return sign_up.strip().lower() or "invite"

    @field_validator("admin_username")
    @classmethod
    def like_a_username(cls, username: str) -> str:
        return username.strip().lower()

    @field_validator("database_url")
    @classmethod
    def use_psycopg3(cls, url: str) -> str:
        """Hosts such as Neon give a plain URL. SQLAlchemy needs the driver named."""
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url.removeprefix(prefix)
        return url


settings = Settings()
