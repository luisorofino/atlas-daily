from dataclasses import replace

import pytest
from sqlalchemy import select

from app import quizzes
from app.config import settings
from app.load_quizzes import load_quizzes
from app.models import Quiz, QuizScore
from app.our_quizzes import OUR_QUIZZES

QUIZZES = "/api/quizzes"
RECIPE = {"categories": ["sovereign"], "answer": "name", "clue": "list"}
SPAIN_AND_PERU = {"picked": ["ES", "PE"], "answer": "name", "clue": "list"}


def quiz_of(**changes):
    quiz = {"title": "Two countries", "seconds": 60, "is_public": True}
    return quiz | {"recipe": SPAIN_AND_PERU} | changes


@pytest.fixture
def ours(session, places):
    load_quizzes(session, OUR_QUIZZES)


def make(player, lang="en", **changes):
    response = player.post(f"{QUIZZES}?lang={lang}", json=quiz_of(**changes))
    assert response.status_code == 201, response.text
    return response.json()


def slugs(client, lang="en"):
    return [quiz["slug"] for quiz in client.get(f"{QUIZZES}?lang={lang}").json()]


def play(player, clock, slug, found, seconds):
    game = player.post(f"{QUIZZES}/{slug}/start").json()["game"]
    clock.wait(seconds)
    data = {"game": game, "found": found}
    return player.post(f"{QUIZZES}/{slug}/finish", json=data)


# ---------- Ours ----------


def test_ours_are_listed_in_every_language_without_an_account(browser, ours):
    visitor = browser()
    english = visitor.get(QUIZZES).json()
    spanish = visitor.get(f"{QUIZZES}?lang=es").json()

    assert len(english) == len(spanish) == len(OUR_QUIZZES)
    first = english[0]
    assert (first["title"], first["answers"]) == ("Every country on the map", 195)
    assert spanish[0]["title"] == "Todos los países en el mapa"
    assert first["author"] is None
    assert not (first["mine"] or first["can_delete"])

    quiz = visitor.get(f"{QUIZZES}/most-people").json()
    assert quiz["codes"][:2] == ["IN", "CN"]


def test_loading_ours_again_keeps_the_scores_unless_the_quiz_changed(
    session, ours, player, clock
):
    ana = player("ana")
    play(ana, clock, "biggest", ["RU"], 10)
    load_quizzes(session, OUR_QUIZZES)
    assert ana.get(f"{QUIZZES}/biggest").json()["best"] == {"found": 1, "seconds": 10}

    quiz = next(quiz for quiz in OUR_QUIZZES if quiz.slug == "biggest")
    load_quizzes(session, [replace(quiz, seconds=99)])
    session.expire_all()
    assert ana.get(f"{QUIZZES}/biggest").json()["best"] is None
    assert slugs(ana) == ["biggest"]  # the others were taken off the list


def test_the_difficulty_of_ours_can_change_and_keeps_the_scores(
    session, ours, player, clock
):
    ana = player("ana")
    play(ana, clock, "biggest", ["RU"], 10)
    quiz = next(quiz for quiz in OUR_QUIZZES if quiz.slug == "biggest")
    assert ana.get(f"{QUIZZES}/biggest").json()["difficulty"] == quiz.difficulty

    load_quizzes(session, [replace(quiz, difficulty="extreme")])
    session.expire_all()
    seen = ana.get(f"{QUIZZES}/biggest").json()
    assert (seen["difficulty"], seen["best"]["found"]) == ("extreme", 1)


# ---------- Making your own ----------


def test_a_quiz_belongs_to_one_language(player, browser):
    made = make(player(), lang="es", title="  Dos   países ")
    assert (made["title"], made["author"], made["mine"]) == (
        "Dos países",
        "The ana",
        True,
    )
    assert sorted(made["codes"]) == ["ES", "PE"]

    visitor = browser()
    assert slugs(visitor, "es") == [made["slug"]]
    assert slugs(visitor, "en") == []
    # A link to it still works from a page in English.
    linked = visitor.get(f"{QUIZZES}/{made['slug']}?lang=en").json()
    assert (linked["title"], linked["language"]) == ("Dos países", "es")


def test_words_use_the_language_of_the_quiz(player):
    words = {"field": "name", "how": "starts", "text": "Alem"}
    made = make(player(), lang="es", recipe=RECIPE | {"words": words})
    assert made["codes"] == ["DE"]


def test_a_private_quiz_does_not_exist_for_others(player, browser):
    ana, ben = player("ana"), player("ben")
    slug = make(ana, is_public=False)["slug"]

    assert slugs(ana) == [slug]
    assert ana.get(f"{QUIZZES}/{slug}").status_code == 200
    for other in (ben, browser()):
        assert slugs(other) == []
        for address in (slug, f"{slug}/leaderboard"):
            assert other.get(f"{QUIZZES}/{address}").status_code == 404
    assert ben.post(f"{QUIZZES}/{slug}/start").status_code == 404
    assert ben.put(f"{QUIZZES}/{slug}", json=quiz_of()).status_code == 404
    assert ben.delete(f"{QUIZZES}/{slug}").status_code == 404


def test_only_the_author_can_change_or_delete_it(player, browser, ours):
    ana, ben = player("ana"), player("ben")
    slug = make(ana)["slug"]
    address = f"{QUIZZES}/{slug}"

    assert ben.put(address, json=quiz_of()).status_code == 403
    assert ben.delete(address).status_code == 403
    assert browser().delete(address).status_code == 401
    # Nobody can change ours.
    assert ana.put(f"{QUIZZES}/biggest", json=quiz_of()).status_code == 403
    assert ana.delete(f"{QUIZZES}/biggest").status_code == 403

    assert ana.put(address, json=quiz_of(title="New one")).json()["title"] == "New one"
    assert ana.delete(address).status_code == 204
    assert ana.get(address).status_code == 404


def test_the_admin_can_delete_public_quizzes(player, ours, monkeypatch):
    ana, ben = player("ana"), player("ben")
    slug = make(ana)["slug"]
    monkeypatch.setattr(settings, "admin_username", "ben")

    assert ben.get(f"{QUIZZES}/{slug}").json()["can_delete"]
    assert ben.put(f"{QUIZZES}/{slug}", json=quiz_of()).status_code == 403
    assert ben.delete(f"{QUIZZES}/biggest").status_code == 403
    assert ben.delete(f"{QUIZZES}/{slug}").status_code == 204


@pytest.mark.parametrize(
    "wrong",
    [
        {"title": "ab"},
        {"title": "x" * 61},
        {"title": "..."},
        {"title": "Nice\u202equiz"},
        {"seconds": 5},
        {"seconds": 4000},
        {"recipe": RECIPE | {"clue": "smell"}},
        {"recipe": {"picked": ["ES", "NOWHERE"], "answer": "name", "clue": "list"}},
        {"recipe": RECIPE | {"categories": []}},  # no answers
    ],
)
def test_refuses_a_quiz_that_is_not_right(player, wrong):
    ana = player()
    assert ana.post(QUIZZES, json=quiz_of(**wrong)).status_code == 422
    assert slugs(ana) == []


def test_an_address_with_strange_signs_is_just_not_found(browser, places):
    for slug in ("%00", "a%00b", "%F0%9F%8C%8D", "nothing"):
        assert browser().get(f"{QUIZZES}/{slug}").status_code == 404


def test_making_quizzes_needs_an_account_and_has_limits(player, browser, monkeypatch):
    visitor = browser()
    assert visitor.post(QUIZZES, json=quiz_of()).status_code == 401
    assert visitor.post(f"{QUIZZES}/preview", json=RECIPE).status_code == 401

    ana = player()
    monkeypatch.setattr(quizzes, "MOST_QUIZZES", 2)
    make(ana), make(ana)
    assert ana.post(QUIZZES, json=quiz_of()).status_code == 409
    monkeypatch.setattr(quizzes.changes, "most", 2)
    assert ana.post(QUIZZES, json=quiz_of()).status_code == 429


def test_preview_gives_the_answers_without_saving(player):
    ana = player()
    assert len(ana.post(f"{QUIZZES}/preview", json=RECIPE).json()) == 195
    none = ana.post(f"{QUIZZES}/preview", json=RECIPE | {"categories": []})
    assert (none.status_code, none.json()) == (200, [])
    assert slugs(ana) == []


# ---------- Scores ----------


def test_only_the_best_result_stays(player, clock):
    ana = player()
    slug = make(ana)["slug"]

    first = play(ana, clock, slug, ["ES", "FR", "ES"], 20).json()
    assert first == {
        "counted": True,
        "found": 1,  # France isn't an answer, and Spain counts once
        "seconds": 20,
        "record": True,
        "best": {"found": 1, "seconds": 20},
    }
    assert play(ana, clock, slug, ["PE"], 30).json()["record"] is False
    assert play(ana, clock, slug, ["PE"], 10).json()["best"]["seconds"] == 10
    better = play(ana, clock, slug, ["PE", "ES"], 50).json()
    assert better["best"] == {"found": 2, "seconds": 50}


def test_the_leaderboard_shows_everybodys_best(player, clock, browser):
    ana, ben, eva = player("ana"), player("ben"), player("eva")
    slug = make(ana)["slug"]
    play(ana, clock, slug, ["ES", "PE"], 30)
    play(ben, clock, slug, ["ES", "PE"], 20)
    play(eva, clock, slug, ["ES"], 5)

    board = browser().get(f"{QUIZZES}/{slug}/leaderboard").json()
    rows = [
        (row["place"], row["name"], row["score"], row["seconds"])
        for row in board["rows"]
    ]
    assert rows == [(1, "The ben", 2, 20), (2, "The ana", 2, 30), (3, "The eva", 1, 5)]
    assert board["players"] == 3
    yours = ana.get(f"{QUIZZES}/{slug}/leaderboard").json()["rows"]
    assert [row["name"] for row in yours if row["you"]] == ["The ana"]


@pytest.mark.parametrize(
    ("found", "seconds", "counted", "saved"),
    [
        (["ES", "PE"], 0.5, False, None),  # nobody types that fast
        (["ES", "PE"], 76, False, None),  # too late
        (["ES", "PE"], 70, True, 60),  # just in time, on a slow connection
        ([], 30, False, None),
    ],
)
def test_times_that_do_not_add_up(player, clock, found, seconds, counted, saved):
    ana = player()
    slug = make(ana)["slug"]
    result = play(ana, clock, slug, found, seconds).json()
    assert result["counted"] is counted
    assert (result["best"] or {}).get("seconds") == saved


@pytest.mark.parametrize(
    ("said", "arrives", "found", "counted", "seconds"),
    [
        (60, 3600, ["ES", "PE"], True, 60),  # the server was asleep when it ended
        (20, 90, ["ES"], True, 20),
        (50, 10, ["ES"], True, 10),  # it can't have taken longer than we measured
        (0, 90, ["ES", "PE", "ES"], True, 0),
        (90, 3600, ["ES"], False, 60),  # it went on after the time was up
    ],
)
def test_a_result_can_arrive_late(
    player, clock, said, arrives, found, counted, seconds
):
    ana = player()
    address = f"{QUIZZES}/{make(ana)['slug']}"
    game = ana.post(f"{address}/start").json()["game"]
    clock.wait(arrives)
    data = {"game": game, "found": found, "seconds": said}
    result = ana.post(f"{address}/finish", json=data).json()
    assert (result["counted"], result["seconds"]) == (counted, seconds)


def test_a_late_result_still_has_to_be_possible(player, clock):
    ana = player()
    address = f"{QUIZZES}/{make(ana, recipe=RECIPE)['slug']}"
    codes = ana.get(address).json()["codes"]
    game = ana.post(f"{address}/start").json()["game"]
    clock.wait(3600)
    data = {"game": game, "found": codes, "seconds": 5}
    assert ana.post(f"{address}/finish", json=data).json()["counted"] is False


def test_only_the_last_game_started_counts_and_only_once(player, clock):
    ana = player()
    address = f"{QUIZZES}/{make(ana)['slug']}"
    first = ana.post(f"{address}/start").json()["game"]
    clock.wait(30)
    second = ana.post(f"{address}/start").json()["game"]
    clock.wait(5)

    def finish(game):
        return ana.post(f"{address}/finish", json={"game": game, "found": ["ES"]})

    assert finish(first).status_code == 409
    assert finish(second).json()["seconds"] == 5
    assert finish(second).status_code == 409


def test_changing_the_recipe_clears_the_scores_but_the_title_does_not(player, clock):
    ana = player()
    address = f"{QUIZZES}/{make(ana)['slug']}"
    play(ana, clock, address.split("/")[-1], ["ES"], 10)

    renamed = ana.put(address, json=quiz_of(title="Another title", is_public=False))
    assert renamed.json()["best"] == {"found": 1, "seconds": 10}
    changed = ana.put(address, json=quiz_of(recipe=RECIPE))
    assert changed.json()["best"] is None
    assert ana.get(f"{address}/leaderboard").json()["rows"] == []
    # They did play it, so it stays in their history.
    assert changed.json()["last_played"] is not None


def test_deleting_a_quiz_deletes_its_scores(session, player, clock):
    ana, ben = player("ana"), player("ben")
    slug = make(ana)["slug"]
    play(ben, clock, slug, ["ES"], 10)
    ana.delete(f"{QUIZZES}/{slug}")
    assert session.scalars(select(Quiz)).all() == []
    assert session.scalars(select(QuizScore)).all() == []


def test_every_game_started_counts_as_played(player, browser, clock):
    ana, visitor = player(), browser()
    address = f"{QUIZZES}/{make(ana)['slug']}"
    assert ana.get(address).json()["plays"] == 0
    assert ana.get(address).json()["last_played"] is None

    assert visitor.post(f"{address}/start").json() == {"game": None}
    assert visitor.post(f"{address}/start?timed=false").json() == {"game": None}
    game = ana.post(f"{address}/start").json()["game"]
    clock.wait(10)
    # Without the clock it is remembered, and the other game goes on.
    assert ana.post(f"{address}/start?timed=false").json() == {"game": None}
    seen = ana.get(address).json()
    assert (seen["plays"], seen["best"]) == (4, None)
    assert seen["last_played"] is not None
    assert visitor.get(address).json()["last_played"] is None
    done = ana.post(f"{address}/finish", json={"game": game, "found": ["ES"]})
    assert done.json()["seconds"] == 10


def test_a_private_quiz_is_not_counted_for_others(player, browser):
    address = f"{QUIZZES}/{make(player(), is_public=False)['slug']}"
    assert browser().post(f"{address}/start").status_code == 404


def test_scores_need_an_account(browser, ours):
    data = {"game": "x", "found": []}
    assert browser().post(f"{QUIZZES}/biggest/finish", json=data).status_code == 401


def test_a_blind_quiz(player):
    blind = make(player(), recipe=RECIPE | {"clue": "none"})
    assert (blind["clue"], len(blind["codes"])) == ("none", blind["answers"])


# ---------- Difficulty ----------


def test_a_player_chooses_the_difficulty_and_can_change_it(player, places, clock):
    ana = player("ana")
    assert make(ana)["difficulty"] == "medium"

    slug = make(ana, difficulty="easy")["slug"]
    play(ana, clock, slug, ["ES"], 10)
    changed = ana.put(f"{QUIZZES}/{slug}", json=quiz_of(difficulty="hard")).json()
    assert changed["difficulty"] == "hard"
    assert changed["best"] == {"found": 1, "seconds": 10}  # the scores stay
    listed = {quiz["slug"]: quiz["difficulty"] for quiz in ana.get(QUIZZES).json()}
    assert listed[slug] == "hard"

    wrong = ana.post(QUIZZES, json=quiz_of(difficulty="impossible"))
    assert wrong.status_code == 422
