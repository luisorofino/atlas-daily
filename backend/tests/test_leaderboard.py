from datetime import date, timedelta

import pytest
from sqlalchemy import select

from app import leaderboard
from app.models import Attempt, DailySet, User

URL = "/api/daily/classic/leaderboard"


@pytest.fixture
def add_attempt(session, clock):
    """Adds an attempt directly, as if someone had played."""

    def add(name, score, seconds, day=date(2027, 1, 3), challenge="classic"):
        query = select(DailySet).where(
            DailySet.challenge == challenge, DailySet.day == day
        )
        daily_set = session.scalar(query) or DailySet(challenge=challenge, day=day)
        user = User(
            username=f"{name}-login".lower(),
            display_name=name,
            password_hash="",
            recovery_hash="",
        )
        end = None if seconds is None else clock.time + timedelta(seconds=seconds)
        attempt = Attempt(
            daily_set=daily_set,
            started_at=clock.time,
            finished_at=end,
            score=score,
        )
        session.add(user)
        session.flush()
        attempt.user_id = user.id
        session.add(attempt)
        session.flush()

    return add


def rows(client, **params):
    found = client.get(URL, params=params).json()["rows"]
    return [(row["place"], row["name"], row["score"], row["seconds"]) for row in found]


def test_most_right_answers_first_then_time_and_equals_share(browser, add_attempt):
    add_attempt("Slow", 9, 80)
    add_attempt("Best", 10, 300)
    add_attempt("bea", 9, 60.2)
    add_attempt("Ana", 9, 60.9)  # the same whole second
    add_attempt("Stopped", 9, None)

    assert rows(browser()) == [
        (1, "Best", 10, 300),
        (2, "Ana", 9, 60),
        (2, "bea", 9, 60),
        (4, "Slow", 9, 80),
    ]


def test_every_day_and_challenge_has_its_own(browser, add_attempt):
    add_attempt("Today", 5, 60)
    add_attempt("Yesterday", 6, 60, day=date(2027, 1, 2))
    add_attempt("Hard", 7, 60, challenge="hard")
    visitor = browser()

    assert rows(visitor) == [(1, "Today", 5, 60)]
    assert rows(visitor, day="2027-01-02") == [(1, "Yesterday", 6, 60)]
    assert rows(visitor, day="2027-01-01") == []
    assert visitor.get(URL, params={"day": "soon"}).status_code == 422


def test_it_shows_no_usernames(browser, add_attempt):
    add_attempt("Ana", 9, 60)
    answer = browser().get(URL)

    assert "ana-login" not in answer.text
    assert answer.json()["rows"][0].keys() == {
        "place",
        "player",
        "name",
        "score",
        "seconds",
        "you",
    }


def test_you_see_your_own_row_wherever_it_is(
    player, browser, add_attempt, right_answers, monkeypatch
):
    monkeypatch.setattr(leaderboard, "SHOWN", 2)
    ana = player()
    ana.play(right_answers, wrong=10)
    for number in range(4):
        add_attempt(f"Player {number}", 9, 60 + number)

    answer = ana.get(URL).json()
    assert answer["players"] == 5
    assert [(row["place"], row["you"]) for row in answer["rows"]] == [
        (1, False),
        (2, False),
        (5, True),
    ]
    assert len(rows(browser())) == 2
