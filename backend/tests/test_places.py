import re

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.load_places import load_capitals, load_places, read_places
from app.models import Capital, Place


def all_rows(session):
    query = select(*Place.__table__.columns).order_by(Place.code)
    return session.execute(query).all()


def test_loads_the_195_sovereign_states(session):
    load_places(session, read_places())

    rows = all_rows(session)
    assert len(rows) == 195
    assert {row.category for row in rows} == {"sovereign"}
    assert {"PS", "VA"} <= {row.code for row in rows}  # the two UN observers


def test_loading_twice_changes_nothing(session):
    assert load_places(session, read_places()) == 195
    first = all_rows(session)

    assert load_places(session, read_places()) == 0
    assert all_rows(session) == first  # includes the ids


def test_reload_corrects_a_changed_row(session):
    load_places(session, read_places())
    spain = session.scalars(select(Place).where(Place.code == "ES")).one()
    original_id = spain.id
    spain.name = "Wrong"
    session.commit()

    assert load_places(session, read_places()) == 1
    session.refresh(spain)
    assert (spain.id, spain.name) == (original_id, "Spain")


def test_database_rejects_an_unknown_category(session):
    place = read_places()[0] | {"category": "kingdom"}

    with pytest.raises(IntegrityError, match="ck_places_category"):
        load_places(session, [place])


def test_flag_ids_are_12_hex_characters():
    assert all(re.fullmatch(r"[0-9a-f]{12}", p["flag"]) for p in read_places())


def capitals_of(session, code):
    query = select(Capital.name).join(Place).where(Place.code == code)
    return session.scalars(query.order_by(Capital.position)).all()


def test_capitals_follow_the_file(session):
    places = read_places()
    load_places(session, places)
    assert load_capitals(session, places) == 195
    assert capitals_of(session, "ZA") == ["Pretoria", "Cape Town", "Bloemfontein"]
    assert load_capitals(session, places) == 0

    south_africa = next(place for place in places if place["code"] == "ZA")
    south_africa["capitals"] = ["Cape Town", "Pretoria"]
    assert load_capitals(session, places) == 1
    assert capitals_of(session, "ZA") == ["Cape Town", "Pretoria"]


# As in Kuwait and Kuwait City.
# fmt: off
NAME_GIVES_IT_AWAY = [
    "AD", "DJ", "GT", "GW", "KW", "LU", "MC", "MX", "PA", "SG", "SM", "ST", "TN", "VA",
]
# fmt: on


def test_which_capitals_are_asked():
    places = read_places()
    never = {place["code"] for place in places if not place["ask_capital"]}
    not_daily = {place["code"] for place in places if not place["ask_capital_daily"]}

    assert never == set(NAME_GIVES_IT_AWAY)
    assert not_daily == never | {"IL", "PS"}
