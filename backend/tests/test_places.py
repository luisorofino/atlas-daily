import re
from collections import Counter

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.load_places import load_capitals, load_places, read_places
from app.models import Capital, Place


def all_rows(session):
    query = select(*Place.__table__.columns).order_by(Place.code)
    return session.execute(query).all()


def test_loads_every_category(session):
    load_places(session, read_places())

    rows = all_rows(session)
    categories = Counter(row.category for row in rows)
    assert categories == {"sovereign": 195, "dependency": 49, "unrecognised": 8}
    sovereign = {row.code for row in rows if row.category == "sovereign"}
    assert {"PS", "VA"} <= sovereign  # the two UN observers


def test_loading_twice_changes_nothing(session):
    assert load_places(session, read_places()) == 252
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
    with_capital = [place for place in places if place["capitals"]]
    assert load_capitals(session, places) == len(with_capital)
    assert capitals_of(session, "ZA") == ["Pretoria", "Cape Town", "Bloemfontein"]
    assert load_capitals(session, places) == 0

    south_africa = next(place for place in places if place["code"] == "ZA")
    south_africa["capitals"] = ["Cape Town", "Pretoria"]
    assert load_capitals(session, places) == 1
    assert capitals_of(session, "ZA") == ["Cape Town", "Pretoria"]


# As in Kuwait and Kuwait City.
# fmt: off
NAME_GIVES_IT_AWAY = [
    "AD", "DJ", "GI", "GT", "GW", "KW", "LU", "MC", "MX", "PA", "PM", "SG", "SM", "ST",
    "TN", "VA",
]
# fmt: on


def test_which_capitals_are_asked():
    places = read_places()
    sovereign = {p["code"] for p in places if p["category"] == "sovereign"}
    never = {p["code"] for p in places if not p["ask_capital"]}
    daily = {p["code"] for p in places if p["ask_capital_daily"]}

    no_capital = {"HK", "MO", "TK"}
    assert never == set(NAME_GIVES_IT_AWAY) | no_capital
    assert daily == sovereign - never - {"IL", "PS"}


def test_a_shared_flag_is_only_asked_for_the_country():
    places = {place["code"]: place for place in read_places()}

    assert places["RE"]["flag"] == places["FR"]["flag"]
    assert places["FR"]["ask_flag"]
    assert not places["RE"]["ask_flag"]
    asked = [place["flag"] for place in places.values() if place["ask_flag"]]
    assert len(asked) == len(set(asked))


def test_shortcuts_are_loaded(session):
    load_places(session, read_places())
    query = select(Place.name_shortcuts, Place.capital_shortcuts)

    usa = session.execute(query.where(Place.code == "US")).one()
    assert "USA" in usa.name_shortcuts
    assert "Washington" in usa.capital_shortcuts
    spain = session.execute(query.where(Place.code == "ES")).one()
    assert spain == ([], [])
