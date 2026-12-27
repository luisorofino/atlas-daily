import json
from datetime import UTC, date, datetime, timedelta
from threading import Thread

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select

from app import daily
from app.config import settings
from app.db import SessionLocal
from app.main import app
from app.models import Answer, Attempt, DailyQuestion, DailySet, User

NOON = datetime(2027, 1, 3, 12, tzinfo=UTC)
URL = "/api/daily/classic"


class Clock:
    """The time the server believes it is."""

    def __init__(self):
        self.time = NOON

    def __call__(self):
        return self.time

    def set(self, day, hour, minute, second=0):
        self.time = datetime(2027, 1, day, hour, minute, second, tzinfo=UTC)

    def wait(self, seconds):
        self.time += timedelta(seconds=seconds)


@pytest.fixture
def clock(monkeypatch):
    clock = Clock()
    monkeypatch.setattr(daily, "now", clock)
    return clock


@pytest.fixture
def player(browser, places, clock):
    """Signs up a player and gives their browser."""

    def sign_up(name="ana"):
        client = browser()
        data = {"invite": "come in", "username": name, "display_name": f"The {name}"}
        data["password"] = "plum tractor violin"
        assert client.post("/api/auth/signup", json=data).status_code == 201
        return client

    return sign_up


@pytest.fixture
def right_answers(session):
    """The answers of the day a player is at, which they can't see."""

    def find(state):
        day = date.fromisoformat(state["day"])
        query = select(DailyQuestion).join(DailySet).where(DailySet.day == day)
        questions = session.scalars(query.order_by(DailyQuestion.position))
        return [question.answer for question in questions]

    return find


def send(client, state, choice, **changes):
    question = state["question"]
    data = {"day": state["day"], "number": question["number"], "choice": choice}
    return client.post(f"{URL}/answers", json=data | changes)


def play(client, right_answers, wrong=0, pause=lambda: None):
    """Play to the end, with the first few answers wrong. Gives the final state."""
    state = client.post(f"{URL}/start").json()
    for number, answer in enumerate(right_answers(state)):
        pause()
        options = state["question"]["options"]
        other = next(option for option in options if option != answer)
        response = send(client, state, other if number < wrong else answer)
        assert response.status_code == 200
        assert response.json()["right"] == (number >= wrong)
        assert response.json()["answer"] == answer
        state = response.json()["daily"]
    return state


def test_without_an_account_you_can_only_read_about_it(browser, places, clock, session):
    visitor = browser()
    state = visitor.get(URL).json()

    assert state["status"] == "not started"
    assert state["length"] == 10
    assert state["day"] == "2027-01-03"
    assert visitor.post(f"{URL}/start").status_code == 401
    data = {"day": "2027-01-03", "number": 1, "choice": "Spain"}
    assert visitor.post(f"{URL}/answers", json=data).status_code == 401
    # Looking doesn't choose the questions yet.
    assert session.scalar(select(func.count()).select_from(DailySet)) == 0


def test_playing_a_whole_daily(player, clock, right_answers):
    ana = player()
    final = play(ana, right_answers, wrong=3, pause=lambda: clock.wait(6.5))

    assert final["status"] == "finished"
    assert final["score"] == 7
    assert final["seconds"] == 65
    assert final["question"] is None
    assert [r["right"] for r in final["review"]] == [False] * 3 + [True] * 7
    assert [r["answer"] for r in final["review"]] == right_answers(final)
    clock.wait(3600)
    assert ana.get(URL).json() == final


def test_the_answer_is_never_sent_early(player, right_answers):
    """Looks at everything the server says before each answer."""
    ana = player()
    state = ana.post(f"{URL}/start").json()
    for answer in right_answers(state):
        for seen in (state, ana.get(URL).json()):
            assert seen["review"] == []
            question = seen["question"]
            assert question.keys() == {"number", "kind", "place", "flag", "options"}
            if question["kind"] == "flag":
                assert question["place"] is None
            else:
                assert question["flag"] is None
            # The answer is there once, as one of the four options.
            assert len(question["options"]) == 4
            assert json.dumps(seen, ensure_ascii=False).count(f'"{answer}"') == 1
        state = send(ana, state, answer).json()["daily"]


def test_coming_back_continues_and_the_clock_keeps_running(player, clock):
    ana = player()
    state = ana.post(f"{URL}/start").json()
    state = send(ana, state, state["question"]["options"][0]).json()["daily"]
    clock.wait(600)

    back = ana.get(URL).json()
    assert back["status"] == "playing"
    assert back["question"] == state["question"]
    assert back["question"]["number"] == 2
    assert back["seconds"] == 600


def test_there_is_one_attempt(player, clock, right_answers, session):
    ana = player()
    first = ana.post(f"{URL}/start").json()
    clock.wait(60)
    again = ana.post(f"{URL}/start").json()

    # The same questions, and the clock wasn't set back.
    assert again["question"] == first["question"]
    assert again["seconds"] == 60
    final = play(ana, right_answers)
    assert ana.post(f"{URL}/start").json() == final
    late = {"day": "2027-01-03", "number": 10, "choice": final["review"][9]["answer"]}
    assert ana.post(f"{URL}/answers", json=late).status_code == 409
    assert session.scalar(select(func.count()).select_from(Attempt)) == 1


def test_answers_that_do_not_count(player, right_answers, session):
    ana = player()
    data = {"day": "2027-01-03", "number": 1, "choice": "Spain"}
    assert ana.post(f"{URL}/answers", json=data).status_code == 409  # not started

    state = ana.post(f"{URL}/start").json()
    answer = right_answers(state)[0]
    assert send(ana, state, "Atlantis").status_code == 422
    assert send(ana, state, answer, number=2).status_code == 409
    assert send(ana, state, answer, number=0).status_code == 409
    assert send(ana, state, answer, day="2027-01-02").status_code == 409
    assert send(ana, state, answer, day="2027-01-04").status_code == 409
    assert session.scalar(select(func.count()).select_from(Answer)) == 0

    assert send(ana, state, answer).status_code == 200
    # Changing your mind after seeing the answer.
    assert send(ana, state, answer).status_code == 409
    assert ana.get(URL).json()["score"] == 1


def test_everyone_gets_the_same_questions(player):
    ana, bea = player("ana"), player("bea")

    assert ana.post(f"{URL}/start").json() == bea.post(f"{URL}/start").json()


def test_midnight_starts_a_new_daily(player, clock, right_answers):
    ana = player()
    clock.set(3, 23, 59, 59)
    first = play(ana, right_answers)
    clock.set(4, 0, 0)
    state = ana.get(URL).json()

    assert first["day"] == "2027-01-03"
    assert state["day"] == "2027-01-04"
    assert state["status"] == "not started"


def test_an_attempt_can_be_finished_shortly_after_midnight(
    player, clock, right_answers
):
    ana = player()
    clock.set(3, 23, 50)
    ana.post(f"{URL}/start")
    clock.set(4, 0, 14, 59)

    # Starting gives yesterday's, which is still open.
    final = play(ana, right_answers)
    assert final["status"] == "finished"
    assert final["day"] == "2027-01-03"
    assert final["seconds"] == 24 * 60 + 59
    assert ana.get(URL).json()["day"] == "2027-01-04"


def test_after_the_extra_time_it_is_over(player, clock, right_answers):
    ana = player()
    clock.set(3, 23, 50)
    state = ana.post(f"{URL}/start").json()
    clock.set(4, 0, 15)

    assert send(ana, state, right_answers(state)[0]).status_code == 409
    new = ana.post(f"{URL}/start").json()
    assert new["day"] == "2027-01-04"
    assert new["question"]["number"] == 1


def test_other_sites_and_unknown_challenges_are_refused(player):
    ana = player()

    assert ana.get("/api/daily/other").status_code == 404
    headers = {"Sec-Fetch-Site": "cross-site"}
    assert ana.post(f"{URL}/start", headers=headers).status_code == 403


@pytest.fixture
def real_ana(real_places, monkeypatch):
    """Ana in the real test database, because this test needs several connections."""
    monkeypatch.setattr(settings, "invite_code", "come in")
    client = TestClient(app, base_url="https://testserver")
    data = {"invite": "come in", "username": "ana", "display_name": "The Ana"}
    data["password"] = "plum tractor violin"
    assert client.post("/api/auth/signup", json=data).status_code == 201
    yield client
    with SessionLocal.begin() as session:
        session.execute(delete(User))


def at_once(action, times=6):
    results = []
    threads = [Thread(target=lambda: results.append(action())) for _ in range(times)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=10)
    return results


def test_many_clicks_at_the_same_moment_count_once(real_ana):
    started = at_once(lambda: real_ana.post(f"{URL}/start"))
    assert [response.status_code for response in started] == [200] * 6
    state = started[0].json()

    choice = state["question"]["options"][0]
    answered = at_once(lambda: send(real_ana, state, choice))
    assert sorted(r.status_code for r in answered) == [200] + [409] * 5
    with SessionLocal() as session:
        assert session.scalar(select(func.count()).select_from(Attempt)) == 1
        assert session.scalar(select(func.count()).select_from(Answer)) == 1
