"""The database tables."""

from datetime import date, datetime
from typing import Any, Literal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import (
    Mapped,
    attribute_keyed_dict,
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
    # File name in /shapes, without ".svg". None when the outline can't be recognised.
    shape: Mapped[str | None] = mapped_column(Text)
    # Roughly how many people live there, and in which year they were counted.
    population: Mapped[int | None] = mapped_column(BigInteger)
    population_year: Mapped[int | None]
    area: Mapped[float | None]  # in square kilometres

    # By language: place.names["es"].name
    names: Mapped[dict[str, PlaceName]] = relationship(
        collection_class=attribute_keyed_dict("language")
    )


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


class User(Base):
    """Someone with an account. No email or real name."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(Text, unique=True)  # private, in lower case
    display_name: Mapped[str] = mapped_column(Text)  # what other players see
    # Only hashes: nobody can read the password or the code, not even us.
    password_hash: Mapped[str] = mapped_column(Text)
    recovery_hash: Mapped[str] = mapped_column(Text)
    # Empty until they choose one: the page then uses the language of the browser.
    language: Mapped[str | None] = mapped_column(Text)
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
    kind: Mapped[str] = mapped_column(Text)  # such as "flag": see challenges.py
    place_id: Mapped[int] = mapped_column(ForeignKey("places.id"))
    # Codes of places, so that each player can see them in their language.
    options: Mapped[list[str]] = mapped_column(
        ARRAY(Text)
    )  # none for the map, or to type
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


# From easy to difficult. A new level is a word here, and its texts in the pages.
Difficulty = Literal["easy", "medium", "hard", "extreme"]


class Quiz(Base):
    """A quiz of ours, or one that a player made. What it asks is in its recipe."""

    __tablename__ = "quizzes"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(Text, unique=True)  # used in its address
    # Nobody for ours.
    owner_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    # By language. It is only listed in the languages that have a title here: all of
    # them for ours, and one for the players'.
    titles: Mapped[dict[str, str]] = mapped_column(JSONB)
    recipe: Mapped[dict[str, Any]] = mapped_column(JSONB)  # see recipes.py
    seconds: Mapped[int]  # to answer
    # One of Difficulty. Whoever makes the quiz decides it.
    difficulty: Mapped[str] = mapped_column(Text, server_default="medium")
    is_public: Mapped[bool]
    # Every game started, by anybody, with or without the clock.
    plays: Mapped[int] = mapped_column(server_default="0")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    owner: Mapped[User | None] = relationship()


class QuizScore(Base):
    """One player in one quiz: when they last played, their best result, and their game."""

    __tablename__ = "quiz_scores"

    quiz_id: Mapped[int] = mapped_column(
        ForeignKey("quizzes.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    played_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Only the last game started counts. Without this, starting again in another tab
    # would shorten the time of the first one.
    game: Mapped[str | None] = mapped_column(Text)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Empty until a game is finished.
    found: Mapped[int | None]
    seconds: Mapped[int | None]
