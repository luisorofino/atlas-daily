"""The database tables."""

from sqlalchemy import CheckConstraint, Text
from sqlalchemy.orm import Mapped, mapped_column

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
    code: Mapped[str] = mapped_column(Text, unique=True)  # two letters, e.g. "ES"
    name: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(Text)
    region: Mapped[str] = mapped_column(Text)
    subregion: Mapped[str] = mapped_column(Text)
    flag: Mapped[str] = mapped_column(Text)  # file name in /flags, without ".svg"
