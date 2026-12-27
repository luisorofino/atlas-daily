"""Settings, read from environment variables."""

from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str
    # The page to try the API by hand. Laptop only: it loads scripts from another site.
    api_docs: bool = False
    # Needed to create an account. Without one, nobody can.
    invite_code: str = ""
    # The account that may delete anybody's quiz. Without one, nobody can.
    admin_username: str = ""

    @field_validator("database_url")
    @classmethod
    def use_psycopg3(cls, url: str) -> str:
        """Hosts such as Neon give a plain URL. SQLAlchemy needs the driver named."""
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url.removeprefix(prefix)
        return url


settings = Settings()
