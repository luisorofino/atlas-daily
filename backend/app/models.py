"""The database tables."""

from datetime import date, datetime

from sqlalchemy import (
    Boolean,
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
from sqlalchemy.orm import (
    Mapped,
    attribute_keyed_dict,
    deferred,
    mapped_column,
    relationship,
)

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
    category: Mapped[str] = mapped_column(Text)
    region: Mapped[str] = mapped_column(Text)
    subregion: Mapped[str] = mapped_column(Text)
    flag: Mapped[str] = mapped_column(Text)  # file name in /flags, without ".svg"
    # False when it has the same flag as its country, as Réunion does.
    ask_flag: Mapped[bool]
    # Countries whose capital isn't disputed. The names also have a say: see PlaceName.
    ask_capital_daily: Mapped[bool]

    # By language: place.names["es"].name
    names: Mapped[dict[str, PlaceName]] = relationship(
        collection_class=attribute_keyed_dict("language")
    )

    # Not used any more, now that the words are in place_names. The next migration
    # removes them. Until every server runs the new version, an old one may read them.
    name: Mapped[str | None] = deferred(mapped_column(Text))
    ask_capital: Mapped[bool | None] = deferred(mapped_column(Boolean))
    name_shortcuts: Mapped[list[str] | None] = deferred(mapped_column(ARRAY(Text)))
    capital_shortcuts: Mapped[list[str] | None] = deferred(mapped_column(ARRAY(Text)))


class PlaceName(Base):
    """All the words about a place in one language. Every place has a row in each."""

    __tablename__ = "place_names"

    place_id: Mapped[int] = mapped_column(
        ForeignKey("places.id", ondelete="CASCADE"), primary_key=True
    )
    language: Mapped[str] = mapped_column(Text, primary_key=True)  # such as "es"
    name: Mapped[str] = mapped_column(Text)
    # None, one or several, in the same order in every language. The first one is the
    # answer a question expects.
    capitals: Mapped[list[str]] = mapped_column(ARRAY(Text))
    # Other answers to accept when the player types, such as "USA".
    name_shortcuts: Mapped[list[str]] = mapped_column(ARRAY(Text))
    capital_shortcuts: Mapped[list[str]] = mapped_column(ARRAY(Text))
    # False when there is no capital, or when the name gives it away.
    ask_capital: Mapped[bool]


class Capital(Base):
    """Not used any more either: the capitals are in place_names."""

    __tablename__ = "capitals"
    __table_args__ = (UniqueConstraint("place_id", "position"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    place_id: Mapped[int] = mapped_column(ForeignKey("places.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(Text)
    position: Mapped[int]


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
    # Codes of places, so that each player can see them in their language. Sets from
    # before there were languages have the English words instead.
    options: Mapped[list[str]] = mapped_column(ARRAY(Text))  # none for the map
    answer: Mapped[str] = mapped_column(Text)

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
