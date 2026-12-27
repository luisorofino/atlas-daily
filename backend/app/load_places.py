"""Copy data/places.json and data/names into the database: python -m app.load_places

Safe to run on every start. Places are matched by code, so their ids stay the
same, and no place is ever deleted.
"""

import json
from pathlib import Path
from typing import Any

from sqlalchemy import Table, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.languages import LANGUAGES, NAMES_DIR
from app.models import Place, PlaceName

PLACES_FILE = Path(__file__).resolve().parent.parent / "data" / "places.json"


def read_places() -> list[dict[str, Any]]:
    return json.loads(PLACES_FILE.read_text(encoding="utf-8"))


def read_names() -> dict[str, dict[str, dict[str, Any]]]:
    """By language, and then by the code of the place."""
    return {
        language: json.loads((NAMES_DIR / f"{language}.json").read_text("utf-8"))
        for language in LANGUAGES
    }


def write_rows(
    session: Session, table: Table, keys: list[str], rows: list[dict[str, Any]]
) -> int:
    """Add new rows and update changed ones. Returns how many were written."""
    statement = insert(table).values(rows)
    columns = [name for name in rows[0] if name not in keys]
    statement = statement.on_conflict_do_update(
        index_elements=keys,
        set_={name: statement.excluded[name] for name in columns},
        # Leave rows that are already right untouched.
        where=or_(
            *(
                table.c[name].is_distinct_from(statement.excluded[name])
                for name in columns
            )
        ),
    )
    return len(session.execute(statement.returning(table.c[keys[0]])).all())


def load_places(session: Session, places: list[dict[str, Any]]) -> int:
    return write_rows(session, Place.__table__, ["code"], places)


def load_names(session: Session, names: dict[str, dict[str, dict[str, Any]]]) -> int:
    query = select(Place.code, Place.id)
    place_ids = {code: place_id for code, place_id in session.execute(query)}
    rows = [
        {"place_id": place_ids[code], "language": language, **words}
        for language, by_code in names.items()
        for code, words in by_code.items()
    ]
    return write_rows(session, PlaceName.__table__, ["place_id", "language"], rows)


def main() -> None:
    places = read_places()
    # begin() commits at the end, or rolls everything back on an error.
    with SessionLocal.begin() as session:
        written = load_places(session, places)
        names = load_names(session, read_names())
    print(
        f"Places: {len(places)} in the file, {written} added or updated. "
        f"Names in {', '.join(LANGUAGES)}: {names} added or updated"
    )


if __name__ == "__main__":
    main()
