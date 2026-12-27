from datetime import date

import pytest

from app.history import streaks
from tests.player import DAILY

URL = f"{DAILY}/history"


@pytest.mark.parametrize(
    ("days", "expected"),
    [
        ([], (0, 0)),
        ([10], (1, 1)),
        ([9], (1, 1)),  # today can still be played
        ([8], (0, 1)),
        ([8, 9, 10], (3, 3)),
        ([1, 2, 3, 4, 9, 10], (2, 4)),
        ([7, 8, 10], (1, 2)),
    ],
)
def test_streaks_on_the_10th(days, expected):
    finished = {date(2027, 1, day) for day in days}

    assert streaks(finished, date(2027, 1, 10)) == expected


def test_a_streak_goes_on_over_the_new_year():
    finished = {date(2026, 12, 31), date(2027, 1, 1)}

    assert streaks(finished, date(2027, 1, 1)) == (2, 2)


def test_finishing_counts_and_the_score_does_not(player, clock, right_answers):
    ana = player()
    for day in (3, 4):
        clock.set(day, 12, 0)
        ana.play(right_answers, wrong=10, pause=lambda: clock.wait(2))
    clock.set(5, 12, 0)
    ana.post(f"{DAILY}/start")

    assert ana.get(URL).json() == {
        "streak": 2,
        "best_streak": 2,
        "days": [
            {"day": "2027-01-05", "score": 0, "length": 10, "seconds": None},
            {"day": "2027-01-04", "score": 0, "length": 10, "seconds": 20},
            {"day": "2027-01-03", "score": 0, "length": 10, "seconds": 20},
        ],
    }
    # Stopping halfway doesn't count, so the 5th is a missed day.
    clock.set(6, 12, 0)
    assert ana.get(URL).json()["streak"] == 0


def test_the_streak_waits_for_an_attempt_that_can_still_be_finished(
    player, clock, right_answers
):
    ana = player()
    ana.play(right_answers)
    clock.set(4, 23, 55)
    ana.post(f"{DAILY}/start")
    clock.set(5, 0, 10)
    assert ana.get(URL).json()["streak"] == 1

    ana.play(right_answers)
    assert ana.get(URL).json()["streak"] == 2
    # The new day can still be played until its end.
    clock.set(5, 23, 59)
    assert ana.get(URL).json()["streak"] == 2


def test_stopping_ends_the_streak(player, clock, right_answers):
    ana = player()
    ana.play(right_answers)
    clock.set(4, 12, 0)
    state = ana.post(f"{DAILY}/start").json()
    assert ana.get(URL).json()["streak"] == 1

    ana.stop(state)
    assert ana.get(URL).json()["streak"] == 0
    assert ana.get(URL).json()["best_streak"] == 1


def test_everyone_sees_only_their_own_days(player, browser, right_answers):
    ana, bea = player("ana"), player("bea")
    ana.play(right_answers)

    assert len(ana.get(URL).json()["days"]) == 1
    assert bea.get(URL).json() == {"streak": 0, "best_streak": 0, "days": []}
    assert browser().get(URL).status_code == 401
