import pytest
from fastapi.testclient import TestClient

from app.db import get_session
from app.load_places import load_capitals, load_places, read_places
from app.main import app


@pytest.fixture
def client(session):
    """The app, using the test's own session, so its data is undone afterwards."""
    app.dependency_overrides[get_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_lists_every_place_by_name(client, session):
    load_places(session, read_places())
    load_capitals(session, read_places())

    response = client.get("/api/places")

    assert response.status_code == 200
    places = response.json()
    assert len(places) == 195
    assert places[0]["name"] == "Afghanistan"
    bolivia = next(place for place in places if place["code"] == "BO")
    expected = next(place for place in read_places() if place["code"] == "BO")
    # Which places the daily leaves out is the server's business.
    del expected["ask_capital_daily"]
    assert bolivia == expected
    assert bolivia["capitals"] == ["Sucre", "La Paz"]


def test_browsers_may_cache_the_list(client):
    response = client.get("/api/places")

    assert response.json() == []
    assert response.headers["cache-control"] == "public, max-age=3600"
