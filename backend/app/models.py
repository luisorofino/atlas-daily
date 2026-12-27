"""The database tables."""

from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Place(Base):
    __tablename__ = "places"
    # Text with a CHECK rather than a Postgres enum: the list is easier to change.
    __table_args__ = (
        CheckConstraint(
            "category IN ('sovereign', 'dependency', 'unrecognised')", name="category"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(Text, unique=True)  # such as "ES"
    name: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(Text)
    region: Mapped[str] = mapped_column(Text)
    subregion: Mapped[str] = mapped_column(Text)
    flag: Mapped[str] = mapped_column(Text)  # file name in /flags, without ".svg"
    # False when it has the same flag as its country, as Réunion does.
    ask_flag: Mapped[bool]
    # False when there is no capital, or when the name gives it away.
    ask_capital: Mapped[bool]
    ask_capital_daily: Mapped[bool]  # sovereign and undisputed only

    # Other answers to accept when the player types, such as "USA". Plain lists rather
    # than a table, because they are only ever read together with their place.
    name_shortcuts: Mapped[list[str]] = mapped_column(ARRAY(Text))
    capital_shortcuts: Mapped[list[str]] = mapped_column(ARRAY(Text))

    capital_rows: Mapped[list[Capital]] = relationship(order_by="Capital.position")

    @property
    def capitals(self) -> list[str]:
        return [row.name for row in self.capital_rows]


class Capital(Base):
    """A separate table, because a place can have none, one or several."""

    __tablename__ = "capitals"
    __table_args__ = (UniqueConstraint("place_id", "position"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    # The link to the place. The database refuses a capital without one.
    place_id: Mapped[int] = mapped_column(ForeignKey("places.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(Text)
    position: Mapped[int]  # 1 is the answer a question expects


class User(Base):
    """Someone with an account. No email or real name."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(Text, unique=True)  # private, in lower case
    display_name: Mapped[str] = mapped_column(Text)  # what other players see
    # Only hashes: nobody can read the password or the code, not even us.
    password_hash: Mapped[str] = mapped_column(Text)
    recovery_hash: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


# "Ana" and "ana" would look like the same player, so only one of them can exist.
Index("uq_users_display_name", func.lower(User.display_name), unique=True)


class LoginSession(Base):
    """A device where someone is logged in. Deleting the row logs it out."""

    __tablename__ = "sessions"

    key_hash: Mapped[str] = mapped_column(Text, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
