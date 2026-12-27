import re
from collections import Counter

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.languages import LANGUAGES
from app.load_places import load_names, load_places, read_names, read_places
from app.models import Place, PlaceName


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
    spain.region = "Wrong"
    session.commit()

    assert load_places(session, read_places()) == 1
    session.refresh(spain)
    assert (spain.id, spain.region) == (original_id, "Europe")


def test_database_rejects_an_unknown_category(session):
    place = read_places()[0] | {"category": "kingdom"}

    with pytest.raises(IntegrityError, match="ck_places_category"):
        load_places(session, [place])


def test_flag_ids_are_12_hex_characters():
    assert all(re.fullmatch(r"[0-9a-f]{12}", p["flag"]) for p in read_places())


def capitals_of(session, code, language="en"):
    query = select(PlaceName.capitals).join(Place).where(Place.code == code)
    return session.scalars(query.where(PlaceName.language == language)).one()


def test_names_follow_the_files(session):
    load_places(session, read_places())
    names = read_names()
    assert load_names(session, names) == 252 * len(LANGUAGES)
    assert capitals_of(session, "ZA") == ["Pretoria", "Cape Town", "Bloemfontein"]
    assert capitals_of(session, "ZA", "es")[1] == "Ciudad del Cabo"
    assert load_names(session, names) == 0

    names["en"]["ZA"]["capitals"] = ["Cape Town", "Pretoria"]
    assert load_names(session, names) == 1
    assert capitals_of(session, "ZA") == ["Cape Town", "Pretoria"]


@pytest.mark.parametrize("language", LANGUAGES)
def test_every_language_is_complete(language):
    english, names = read_names()["en"], read_names()[language]
    assert names.keys() == {place["code"] for place in read_places()}
    for code, words in names.items():
        assert words["name"]
        # The same capitals in the same order, because the first one is the answer.
        assert len(words["capitals"]) == len(english[code]["capitals"])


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
    names = read_names()
    never = {code for code, words in names["en"].items() if not words["ask_capital"]}
    daily = {p["code"] for p in places if p["ask_capital_daily"]}

    no_capital = {"HK", "MO", "TK"}
    assert never == set(NAME_GIVES_IT_AWAY) | no_capital
    assert daily == sovereign - {"IL", "PS"}
    # Argel is the capital of Argelia, but Algiers and Algeria are different enough.
    assert names["en"]["DZ"]["ask_capital"]
    assert not names["es"]["DZ"]["ask_capital"]


def test_a_shared_flag_is_only_asked_for_the_country():
    places = {place["code"]: place for place in read_places()}

    assert places["RE"]["flag"] == places["FR"]["flag"]
    assert places["FR"]["ask_flag"]
    assert not places["RE"]["ask_flag"]
    asked = [place["flag"] for place in places.values() if place["ask_flag"]]
    assert len(asked) == len(set(asked))


def test_shortcuts_are_loaded(session):
    load_places(session, read_places())
    load_names(session, read_names())
    query = select(PlaceName.name_shortcuts, PlaceName.capital_shortcuts).join(Place)
    query = query.where(PlaceName.language == "en")

    usa = session.execute(query.where(Place.code == "US")).one()
    assert "USA" in usa.name_shortcuts
    assert "Washington" in usa.capital_shortcuts
    spain = session.execute(query.where(Place.code == "ES")).one()
    assert spain == ([], [])


def test_every_place_has_plausible_figures():
    places = {place["code"]: place for place in read_places()}
    assert all(
        place["population"] > 0 and place["area"] > 0 for place in places.values()
    )
    assert all(2015 < place["population_year"] < 2100 for place in places.values())

    states = [p for p in places.values() if p["category"] == "sovereign"]
    by_people = sorted(states, key=lambda place: -place["population"])
    by_size = sorted(states, key=lambda place: -place["area"])
    assert [place["code"] for place in by_people[:3]] == ["IN", "CN", "US"]
    assert [place["code"] for place in by_size[:2]] == ["RU", "CA"]
    assert [place["code"] for place in by_size[-2:]] == ["MC", "VA"]


def test_almost_every_place_has_its_own_outline():
    shapes = [place["shape"] for place in read_places() if place["shape"]]
    assert len(shapes) > 220
    assert len(set(shapes)) == len(shapes)
