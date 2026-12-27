"""Copy data/places.json into the database: python -m app.load_places

Safe to run on every start. Rows are matched by code, so ids stay the same, and
nothing is ever deleted.
"""

import json
from pathlib import Path

from sqlalchemy import or_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Place

PLACES_FILE = Path(__file__).resolve().parent.parent / "data" / "places.json"


def read_places() -> list[dict[str, str]]:
    return json.loads(PLACES_FILE.read_text(encoding="utf-8"))


def load_places(session: Session, places: list[dict[str, str]]) -> int:
    """Add new places and update changed ones. Returns how many rows were written."""
    statement = insert(Place).values(places)
    columns = [name for name in places[0] if name != "code"]
    statement = statement.on_conflict_do_update(
        index_elements=[Place.code],
        set_={name: statement.excluded[name] for name in columns},
        # Leave rows that are already right untouched.
        where=or_(
            *(
                Place.__table__.c[name].is_distinct_from(statement.excluded[name])
                for name in columns
            )
        ),
    )
    return len(session.execute(statement.returning(Place.id)).all())


def main() -> None:
    places = read_places()
    # begin() commits at the end, or rolls everything back on an error.
    with SessionLocal.begin() as session:
        written = load_places(session, places)
    print(f"Places: {len(places)} in the file, {written} added or updated")


if __name__ == "__main__":
    main()
