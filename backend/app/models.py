"""The database tables."""

from datetime import date, datetime

from sqlalchemy import (
    CheckConstraint,
    Date,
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


class DailySet(Base):
    """The questions of one challenge on one day, the same for every player."""

    __tablename__ = "daily_sets"
    # The database itself refuses a second set for the same day.
    __table_args__ = (UniqueConstraint("challenge", "day"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    challenge: Mapped[str] = mapped_column(Text)  # a slug from challenges.py
    day: Mapped[date] = mapped_column(Date)  # in UTC

    questions: Mapped[list[DailyQuestion]] = relationship(
        order_by="DailyQuestion.position"
    )


class DailyQuestion(Base):
    """One question, stored as it is shown, so later changes to a place don't alter it."""

    __tablename__ = "daily_questions"
    __table_args__ = (UniqueConstraint("set_id", "position"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    set_id: Mapped[int] = mapped_column(ForeignKey("daily_sets.id", ondelete="CASCADE"))
    position: Mapped[int]  # from 1
    kind: Mapped[str] = mapped_column(Text)  # "flag", "capital" or "map"
    place_id: Mapped[int] = mapped_column(ForeignKey("places.id"))
    options: Mapped[list[str]] = mapped_column(ARRAY(Text))  # none for the map
    answer: Mapped[str] = mapped_column(Text)  # for the map, the code of the place

    place: Mapped[Place] = relationship()


class Attempt(Base):
    """One player playing one daily set."""

    __tablename__ = "attempts"
    # This is what makes it one attempt per day: the database refuses a second one.
    __table_args__ = (
        UniqueConstraint("set_id", "user_id"),
        CheckConstraint("finished_at IS NULL OR stopped_at IS NULL", name="one_end"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    set_id: Mapped[int] = mapped_column(ForeignKey("daily_sets.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # Empty until the last question is answered. Some attempts are never finished.
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # When the player chose to stop. Like an unfinished one, it doesn't count.
    stopped_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    score: Mapped[int]  # right answers so far

    daily_set: Mapped[DailySet] = relationship()
    answers: Mapped[list[Answer]] = relationship()

    @property
    def ended_at(self) -> datetime | None:
        return self.finished_at or self.stopped_at


class Answer(Base):
    __tablename__ = "answers"

    # Both together are the key, so a question can only be answered once per attempt.
    attempt_id: Mapped[int] = mapped_column(
        ForeignKey("attempts.id", ondelete="CASCADE"), primary_key=True
    )
    question_id: Mapped[int] = mapped_column(
        ForeignKey("daily_questions.id", ondelete="CASCADE"), primary_key=True
    )
    choice: Mapped[str] = mapped_column(Text)
    is_right: Mapped[bool]
