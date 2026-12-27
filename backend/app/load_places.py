"""Copy data/places.json into the database: python -m app.load_places

Safe to run on every start. Places are matched by code, so their ids stay the
same, and no place is ever deleted.
"""

import json
from collections import defaultdict
from pathlib import Path
from typing import Any

from sqlalchemy import delete, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Capital, Place

PLACES_FILE = Path(__file__).resolve().parent.parent / "data" / "places.json"


def read_places() -> list[dict[str, Any]]:
    return json.loads(PLACES_FILE.read_text(encoding="utf-8"))


def load_places(session: Session, places: list[dict[str, Any]]) -> int:
    """Add new places and update changed ones. Returns how many rows were written."""
    rows = [{k: v for k, v in place.items() if k != "capitals"} for place in places]
    statement = insert(Place).values(rows)
    columns = [name for name in rows[0] if name != "code"]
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


def load_capitals(session: Session, places: list[dict[str, Any]]) -> int:
    """Replace the capitals of places where they differ. Returns how many places."""
    query = select(Place.code, Place.id)
    place_ids = {code: place_id for code, place_id in session.execute(query)}
    current = defaultdict(list)
    query = select(Capital.place_id, Capital.name).order_by(Capital.position)
    for place_id, name in session.execute(query):
        current[place_id].append(name)

    changed = 0
    for place in places:
        place_id = place_ids[place["code"]]
        if current[place_id] == place["capitals"]:
            continue
        session.execute(delete(Capital).where(Capital.place_id == place_id))
        for position, name in enumerate(place["capitals"], start=1):
            session.add(Capital(place_id=place_id, name=name, position=position))
        changed += 1
    session.flush()
    return changed


def main() -> None:
    places = read_places()
    # begin() commits at the end, or rolls everything back on an error.
    with SessionLocal.begin() as session:
        written = load_places(session, places)
        capitals = load_capitals(session, places)
    print(
        f"Places: {len(places)} in the file, {written} added or updated, "
        f"{capitals} with new capitals"
    )


if __name__ == "__main__":
    main()
