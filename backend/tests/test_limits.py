import pytest
from fastapi.testclient import TestClient

from app import limits
from app.limits import Limiter
from app.main import app

client = TestClient(app)


@pytest.fixture
def clock(monkeypatch):
    """A clock that only moves when the test says so."""
    now = [1000.0]
    monkeypatch.setattr(limits.time, "monotonic", lambda: now[0])
    return now


def test_allows_a_number_of_events_in_a_period(clock):
    limiter = Limiter(most=2, seconds=60)
    assert limiter.use("a") == 0
    clock[0] += 20
    assert limiter.use("a") == 0

    assert limiter.use("a") == 41  # until the first one is 60 seconds old
    assert limiter.use("b") == 0
    clock[0] += 41
    assert limiter.use("a") == 0
    assert limiter.use("a") > 0
    limiter.forget("a")
    assert limiter.use("a") == 0


def test_made_up_keys_do_not_fill_the_memory(clock, monkeypatch):
    monkeypatch.setattr(limits, "MANY_KEYS", 5)
    limiter = Limiter(most=2, seconds=60)
    for number in range(50):
        limiter.use(str(number))

    assert len(limiter.events) <= 5


def test_too_many_requests_are_refused():
    # An address that doesn't exist, so that no database is needed.
    for _ in range(limits.requests.most):
        assert client.get("/api/nothing").status_code == 404
    refused = client.get("/api/nothing")

    assert refused.status_code == 429
    assert 0 < int(refused.headers["Retry-After"]) <= 61
    assert refused.headers["X-Content-Type-Options"] == "nosniff"
    # Others can go on, and so can the host's health check.
    other = {"X-Forwarded-For": "203.0.113.7, 10.0.0.1"}
    assert client.get("/api/nothing", headers=other).status_code == 404
    assert client.get("/api/health").status_code == 200
