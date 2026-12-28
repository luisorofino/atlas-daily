import json
from dataclasses import replace
from threading import Thread

import pytest
from sqlalchemy import delete, func, select

from app import daily
from app.challenges import CHALLENGES, Part
from app.config import settings
from app.db import SessionLocal
from app.models import Answer, Attempt, DailyQuestion, DailySet, User
from tests.player import DAILY, Player


def test_without_an_account_you_can_only_read_about_it(browser, places, clock, session):
    visitor = browser()
    state = visitor.get(DAILY).json()

    assert state["status"] == "not started"
    assert state["length"] == 10
    assert state["day"] == "2027-01-03"
    assert visitor.post(f"{DAILY}/start").status_code == 401
    data = {"day": "2027-01-03", "number": 1, "choice": "Spain"}
    assert visitor.post(f"{DAILY}/answers", json=data).status_code == 401
    # Looking doesn't choose the questions yet.
    assert session.scalar(select(func.count()).select_from(DailySet)) == 0


def test_playing_a_whole_daily(player, clock, right_answers):
    ana = player()
    final = ana.play(right_answers, wrong=3, pause=lambda: clock.wait(6.5))

    assert final["status"] == "finished"
    assert final["score"] == 7
    assert final["seconds"] == 65
    assert final["question"] is None
    assert [r["right"] for r in final["review"]] == [False] * 3 + [True] * 7
    assert [r["answer"] for r in final["review"]] == right_answers(final)
    clock.wait(3600)
    assert ana.get(DAILY).json() == final


def test_the_answer_is_never_sent_early(player, right_answers):
    """Looks at everything the server says before each answer."""
    ana = player()
    state = ana.post(f"{DAILY}/start").json()
    for answer in right_answers(state):
        for seen in (state, ana.get(DAILY).json()):
            assert seen["review"] == []
            question = seen["question"]
            assert question.keys() == {
                *("number", "kind", "place", "flag", "shape", "options", "typed")
            }
            assert question["shape"] is None
            if question["kind"] == "flag":
                assert question["place"] is None
            else:
                assert question["flag"] is None
            # The answer is there once, as one of the four options.
            assert len(question["options"]) == 4
            assert json.dumps(seen, ensure_ascii=False).count(f'"{answer}"') == 1
        state = ana.answer(state, answer).json()["daily"]


def test_coming_back_continues_and_the_clock_keeps_running(player, clock):
    ana = player()
    state = ana.post(f"{DAILY}/start").json()
    state = ana.answer(state, state["question"]["options"][0]).json()["daily"]
    clock.wait(600)

    back = ana.get(DAILY).json()
    assert back["status"] == "playing"
    assert back["question"] == state["question"]
    assert back["question"]["number"] == 2
    assert back["seconds"] == 600


def test_there_is_one_attempt(player, clock, right_answers, session):
    ana = player()
    first = ana.post(f"{DAILY}/start").json()
    clock.wait(60)
    again = ana.post(f"{DAILY}/start").json()

    # The same questions, and the clock wasn't set back.
    assert again["question"] == first["question"]
    assert again["seconds"] == 60
    final = ana.play(right_answers)
    assert ana.post(f"{DAILY}/start").json() == final
    late = {"day": "2027-01-03", "number": 10, "choice": final["review"][9]["answer"]}
    assert ana.post(f"{DAILY}/answers", json=late).status_code == 409
    assert session.scalar(select(func.count()).select_from(Attempt)) == 1


def test_answers_that_do_not_count(player, right_answers, session):
    ana = player()
    data = {"day": "2027-01-03", "number": 1, "choice": "Spain"}
    assert ana.post(f"{DAILY}/answers", json=data).status_code == 409  # not started

    state = ana.post(f"{DAILY}/start").json()
    answer = right_answers(state)[0]
    assert ana.answer(state, "Atlantis").status_code == 422
    assert ana.answer(state, answer, number=2).status_code == 409
    assert ana.answer(state, answer, number=0).status_code == 409
    assert ana.answer(state, answer, day="2027-01-02").status_code == 409
    assert ana.answer(state, answer, day="2027-01-04").status_code == 409
    assert session.scalar(select(func.count()).select_from(Answer)) == 0

    assert ana.answer(state, answer).status_code == 200
    # Changing your mind after seeing the answer.
    assert ana.answer(state, answer).status_code == 409
    assert ana.get(DAILY).json()["score"] == 1


def test_changing_a_challenge_leaves_the_set_of_today_alone(player, monkeypatch):
    ana = player()
    ana.post(f"{DAILY}/start")
    longer = replace(CHALLENGES["classic"], parts=(Part("flag", 15),))
    monkeypatch.setitem(CHALLENGES, "classic", longer)

    assert ana.get(DAILY).json()["length"] == 10


def test_stopping_shows_the_answers_and_cannot_be_undone(player, right_answers, clock):
    ana = player()
    state = ana.post(f"{DAILY}/start").json()
    answers = right_answers(state)
    state = ana.answer(state, answers[0]).json()["daily"]
    clock.wait(30)

    stopped = ana.stop(state).json()
    assert stopped["status"] == "stopped"
    assert stopped["score"] == 1
    assert stopped["question"] is None
    assert [r["answer"] for r in stopped["review"]] == answers
    assert [r["choice"] for r in stopped["review"]] == [answers[0]] + [None] * 9

    clock.wait(60)
    assert ana.post(f"{DAILY}/start").json() == stopped
    assert ana.get(DAILY).json() == stopped
    assert ana.answer(state, answers[1]).status_code == 409
    assert ana.stop(state).status_code == 409
    assert ana.get(f"{DAILY}/leaderboard").json()["players"] == 0


def test_stopping_what_is_not_open(player, right_answers, clock):
    ana = player()
    assert ana.stop({"day": "2027-01-03"}).status_code == 409  # not started
    final = ana.play(right_answers)
    assert ana.stop(final).status_code == 409
    assert ana.get(DAILY).json()["status"] == "finished"


def test_stopping_after_midnight_leaves_the_new_daily(player, clock):
    ana = player()
    clock.set(3, 23, 55)
    state = ana.post(f"{DAILY}/start").json()
    clock.set(4, 0, 5)
    assert ana.stop(state).json()["day"] == "2027-01-03"

    assert ana.get(DAILY).json()["day"] == "2027-01-04"
    assert ana.post(f"{DAILY}/start").json()["status"] == "playing"


MAP = "/api/daily/map"
SHAPE = "/api/daily/shape"


def wrong_code(place):
    return "ES" if place.code != "ES" else "FR"


def test_finding_places_on_the_map(player, places):
    ana = player()
    state = ana.post(f"{MAP}/start").json()
    by_name = {place.names["en"].name: place for place in places.values()}
    asked = []
    for number in range(10):
        question = state["question"]
        assert (question["kind"], question["options"]) == ("map", [])
        asked.append(by_name[question["place"]])
        code = asked[-1].code
        assert code not in json.dumps(question)
        data = {"day": state["day"], "number": number + 1}
        for impossible in ("nowhere", question["place"]):
            response = ana.post(f"{MAP}/answers", json=data | {"choice": impossible})
            assert response.status_code == 422
        # One wrong place, one "I don't know", and the rest right.
        choice = [wrong_code(asked[-1]), ""][number] if number < 2 else code
        answered = ana.post(f"{MAP}/answers", json=data | {"choice": choice}).json()
        assert answered["answer"] == code
        assert answered["right"] == (number >= 2)
        state = answered["daily"]

    assert sorted(place.category for place in asked) == (
        ["dependency"] * 2 + ["sovereign"] * 7 + ["unrecognised"]
    )
    assert state["score"] == 8
    review = state["review"]
    assert [r["answer"] for r in review] == [place.names["en"].name for place in asked]
    assert review[0]["choice"] == places[wrong_code(asked[0])].names["en"].name
    assert review[1]["choice"] is None
    assert review[2]["choice"] == asked[2].names["en"].name


def test_typing_the_country_of_a_shape(player, places, session):
    ana, blas, eva = player("ana"), player("blas"), player("eva")
    state = ana.post(f"{SHAPE}/start").json()
    question = state["question"]
    assert (question["kind"], question["typed"]) == ("shape", True)
    assert question["place"] is question["flag"] is None
    assert question["options"] == []
    code = session.scalar(select(DailyQuestion.answer).join(DailySet))
    place = places[code]
    assert place.category == "sovereign"
    assert question["shape"] == place.shape

    def reply(who, text, lang="en"):
        who.post(f"{SHAPE}/start")
        data = {"day": state["day"], "number": 1, "choice": text}
        return who.post(f"{SHAPE}/answers?lang={lang}", json=data).json()

    # Without spaces, in capitals and with a sign that can't be seen.
    english = place.names["en"].name
    answered = reply(ana, english.upper().replace(" ", "") + "\x00")
    assert (answered["right"], answered["answer"]) == (True, english)
    assert answered["daily"]["status"] == "finished"
    # Wrong, and shown as it was typed.
    wrong = reply(blas, "Atlantis", "es")
    assert (wrong["right"], wrong["answer"]) == (False, place.names["es"].name)
    assert wrong["daily"]["review"][0]["choice"] == "Atlantis"
    assert wrong["daily"]["review"][0]["shape"] == place.shape
    unknown = reply(eva, "")
    assert unknown["right"] is False
    assert unknown["daily"]["review"][0]["choice"] is None
    rows = ana.get(f"{SHAPE}/leaderboard").json()["rows"]
    assert [row["score"] for row in rows] == [1, 0, 0]


def test_the_overview_shows_every_challenge(player, browser, right_answers):
    ana = player()
    final = ana.play(right_answers, wrong=4)
    ana.post(f"{MAP}/start")

    found = ana.get("/api/daily").json()
    assert [row["slug"] for row in found] == list(CHALLENGES)
    assert [row["status"] for row in found] == [
        "finished",
        "playing",
        "not started",
    ]
    assert found[0]["score"] == final["score"] == 6
    assert found[1]["kinds"] == ["map"]
    # Neither the questions nor the answers are in it.
    assert not {"question", "review"} & set(found[0])
    visitor = browser().get("/api/daily").json()
    assert {row["status"] for row in visitor} == {"not started"}


def test_everyone_gets_the_same_questions(player):
    ana, bea = player("ana"), player("bea")

    assert ana.post(f"{DAILY}/start").json() == bea.post(f"{DAILY}/start").json()


def test_midnight_starts_a_new_daily(player, clock, right_answers):
    ana = player()
    clock.set(3, 23, 59, 59)
    first = ana.play(right_answers)
    clock.set(4, 0, 0)
    state = ana.get(DAILY).json()

    assert first["day"] == "2027-01-03"
    assert state["day"] == "2027-01-04"
    assert state["status"] == "not started"


def test_an_attempt_can_be_finished_shortly_after_midnight(
    player, clock, right_answers
):
    ana = player()
    clock.set(3, 23, 50)
    ana.post(f"{DAILY}/start")
    clock.set(4, 0, 14, 59)

    # Starting gives yesterday's, which is still open.
    final = ana.play(right_answers)
    assert final["status"] == "finished"
    assert final["day"] == "2027-01-03"
    assert final["seconds"] == 24 * 60 + 59
    assert ana.get(DAILY).json()["day"] == "2027-01-04"


def test_after_the_extra_time_it_is_over(player, clock, right_answers):
    ana = player()
    clock.set(3, 23, 50)
    state = ana.post(f"{DAILY}/start").json()
    clock.set(4, 0, 15)

    assert ana.answer(state, right_answers(state)[0]).status_code == 409
    new = ana.post(f"{DAILY}/start").json()
    assert new["day"] == "2027-01-04"
    assert new["question"]["number"] == 1


def test_other_sites_and_unknown_challenges_are_refused(player):
    ana = player()

    assert ana.get("/api/daily/other").status_code == 404
    headers = {"Sec-Fetch-Site": "cross-site"}
    assert ana.post(f"{DAILY}/start", headers=headers).status_code == 403


@pytest.fixture
def real_ana(real_places, monkeypatch):
    """Ana in the real test database, because this test needs several connections."""
    monkeypatch.setattr(settings, "invite_code", "come in")
    ana = Player()
    try:
        ana.sign_up("ana")
        yield ana
    finally:  # also when signing up fails, or the next run finds her there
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
    started = at_once(lambda: real_ana.post(f"{DAILY}/start"))
    assert [response.status_code for response in started] == [200] * 6
    state = started[0].json()

    choice = state["question"]["options"][0]
    answered = at_once(lambda: real_ana.answer(state, choice))
    assert sorted(r.status_code for r in answered) == [200] + [409] * 5
    with SessionLocal() as session:
        assert session.scalar(select(func.count()).select_from(Attempt)) == 1
        assert session.scalar(select(func.count()).select_from(Answer)) == 1


def test_reading_while_the_last_answer_is_saved(real_ana, monkeypatch):
    """The other tab reads the attempt just before the last answer is saved."""
    state = real_ana.post(f"{DAILY}/start").json()
    for _ in range(9):
        choice = state["question"]["options"][0]
        state = real_ana.answer(state, choice).json()["daily"]

    really_describe = daily.describe

    def slow(*args):
        monkeypatch.setattr(daily, "describe", really_describe)
        choice = state["question"]["options"][0]
        assert real_ana.answer(state, choice).status_code == 200
        return really_describe(*args)

    monkeypatch.setattr(daily, "describe", slow)
    seen = real_ana.get(DAILY)
    assert seen.status_code == 200
    assert seen.json()["question"]["number"] == 10
    assert real_ana.get(DAILY).json()["status"] == "finished"


def test_the_same_daily_in_two_languages(player, right_answers):
    ana, blas = player("ana"), player("blas")
    ana.play(right_answers)

    state = blas.post(f"{DAILY}/start?lang=es").json()
    assert state["name"] == "Clásico"
    english = right_answers(state)
    for number, right in enumerate(right_answers(state, "es")):
        # Changing the language in the middle shows the same question in the other one.
        if number == 5:
            other = blas.get(DAILY).json()["question"]
            assert english[5] in other["options"]
            assert len(other["options"]) == len(state["question"]["options"])
        question = state["question"]
        data = {"day": state["day"], "number": question["number"], "choice": right}
        answered = blas.post(f"{DAILY}/answers?lang=es", json=data).json()
        assert (answered["right"], answered["answer"]) == (True, right)
        state = answered["daily"]

    assert state["score"] == 10
    assert [r["choice"] for r in state["review"]] == right_answers(state, "es")
    assert [r["choice"] for r in blas.get(DAILY).json()["review"]] == english
    assert ana.get(f"{DAILY}/leaderboard").json()["players"] == 2
