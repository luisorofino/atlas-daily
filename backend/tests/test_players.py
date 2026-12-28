from app.challenges import CHALLENGES
from tests.player import DAILY
from tests.test_quizzes import QUIZZES, make, play


def profile_of(reader, name, lang="en"):
    """Opens it as people do: from a leaderboard."""
    rows = reader.get(f"{DAILY}/leaderboard").json()["rows"]
    number = next(row["player"] for row in rows if row["name"] == name)
    return reader.get(f"/api/players/{number}?lang={lang}")


def play_daily(player, clock, right_answers, wrong=0):
    player.play(right_answers, wrong=wrong, pause=lambda: clock.wait(2))


def test_the_stats_of_another_player(player, clock, right_answers):
    ana, ben = player("ana"), player("ben")
    for day, wrong in ((3, 5), (4, 2)):
        clock.set(day, 12, 0)
        play_daily(ben, clock, right_answers, wrong)

    seen = profile_of(ana, "The ben").json()

    assert (seen["name"], seen["you"]) == ("The ben", False)
    assert [one["slug"] for one in seen["dailies"]] == list(CHALLENGES)
    assert seen["dailies"][0] == {
        "slug": "classic",
        "name": "Classic",
        "length": 10,
        "days": 2,
        "streak": 2,
        "best_streak": 2,
        "average": 6.5,
        "best": {"score": 8, "seconds": 20},
    }
    unplayed = seen["dailies"][1]
    assert (unplayed["days"], unplayed["average"], unplayed["best"]) == (0, None, None)
    assert (seen["quizzes"], seen["results"], seen["made"]) == (0, [], [])
    assert profile_of(ben, "The ben").json()["you"] is True
    assert profile_of(ana, "The ben", "es").json()["dailies"][0]["name"] == "Clásico"


def test_a_daily_that_is_not_finished_does_not_count(player, clock, right_answers):
    ana, ben = player("ana"), player("ben")
    play_daily(ben, clock, right_answers)
    clock.set(4, 12, 0)
    ben.post(f"{DAILY}/start")

    clock.set(3, 13, 0)
    number = profile_of(ana, "The ben").request.url.path
    clock.set(4, 13, 0)
    classic = ana.get(number).json()["dailies"][0]
    assert (classic["days"], classic["streak"], classic["average"]) == (1, 1, 10)


def test_quizzes_with_their_place_and_never_the_private_ones(
    player, clock, right_answers
):
    ana, ben = player("ana"), player("ben")
    play_daily(ben, clock, right_answers)
    shared = make(ben, title="For everybody")["slug"]
    second = make(ana, title="Of Ana")["slug"]
    secret = make(ben, title="Only mine", is_public=False)["slug"]
    spanish = make(ben, lang="es", title="En castellano")["slug"]
    play(ben, clock, shared, ["ES", "PE"], 20)
    play(ben, clock, second, ["ES"], 20)
    play(ana, clock, second, ["ES", "PE"], 20)
    play(ben, clock, secret, ["ES"], 20)
    play(ben, clock, spanish, ["ES"], 20)

    for reader in (ana, ben):  # they see what the others see
        seen = profile_of(reader, "The ben").json()
        assert seen["quizzes"] == 2
        assert [
            (one["slug"], one["place"], one["found"]) for one in seen["results"]
        ] == [
            (shared, 1, 2),
            (second, 2, 1),
        ]
        assert seen["results"][0]["answers"] == 2
        assert seen["made"] == [{"slug": shared, "title": "For everybody"}]
    assert [one["slug"] for one in profile_of(ana, "The ben", "es").json()["made"]] == [
        spanish
    ]


def test_it_never_shows_the_username(player, clock, right_answers):
    ana, ben = player("ana"), player("ben")
    play_daily(ben, clock, right_answers)
    seen = profile_of(ana, "The ben")
    assert "username" not in seen.text
    assert '"ben"' not in seen.text


def test_visitors_get_neither_profiles_nor_their_addresses(
    player, browser, clock, right_answers
):
    ana, visitor = player("ana"), browser()
    play_daily(ana, clock, right_answers)
    slug = make(ana)["slug"]
    play(ana, clock, slug, ["ES"], 20)

    assert visitor.get("/api/players/1").status_code == 401
    assert visitor.get(f"{DAILY}/leaderboard").json()["rows"][0]["player"] is None
    board = visitor.get(f"{QUIZZES}/{slug}/leaderboard").json()
    assert board["rows"][0]["player"] is None
    quiz = visitor.get(f"{QUIZZES}/{slug}").json()
    assert (quiz["author"], quiz["author_id"]) == ("The ana", None)
    assert ana.get(f"{QUIZZES}/{slug}").json()["author_id"] is not None


def test_players_that_do_not_exist(player):
    ana = player()
    for number in (0, -1, 2**31 - 1, 2**31, 10**30):
        response = ana.get(f"/api/players/{number}?lang=es")
        assert response.status_code == 404
        assert response.json()["detail"] == "Este jugador no existe."


def test_a_profile_can_not_be_changed(player, clock, right_answers):
    ana, ben = player("ana"), player("ben")
    play_daily(ben, clock, right_answers)
    address = profile_of(ana, "The ben").request.url.path
    for method in ("POST", "PUT", "PATCH", "DELETE"):
        assert ana.request(method, address, json={"name": "x"}).status_code == 405
