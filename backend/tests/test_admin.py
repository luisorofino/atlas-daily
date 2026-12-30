import pytest
from sqlalchemy import func, select

from app.config import settings
from app.models import Attempt, Quiz, QuizScore, User
from tests.player import DAILY

QUIZZES = "/api/quizzes"
QUIZ = {
    "title": "Mine",
    "seconds": 60,
    "is_public": True,
    "recipe": {"categories": ["sovereign"], "answer": "name", "clue": "list"},
}


@pytest.fixture
def admin(player, monkeypatch):
    admin = player("boss")
    monkeypatch.setattr(settings, "admin_username", "boss")
    return admin


def address(player, prefix="/api/admin"):
    return f"{prefix}/players/{player.get('/api/me').json()['id']}"


def test_the_admin_can_rename_a_player(player, admin):
    ana = player("ana")
    profile = address(ana, "/api")
    assert admin.get(profile).json()["can_manage"]

    assert (
        admin.patch(address(ana), json={"display_name": "Player 1"}).status_code == 204
    )
    assert ana.get("/api/me").json()["display_name"] == "Player 1"
    for name, status in (("The boss", 409), ("<b>", 422)):
        response = admin.patch(address(ana), json={"display_name": name})
        assert response.status_code == status


def test_the_admin_can_delete_a_player_and_all_that_is_theirs(
    player, admin, session, clock, right_answers
):
    ana = player("ana")
    ana.play(right_answers, pause=lambda: clock.wait(1))
    slug = ana.post(QUIZZES, json=QUIZ).json()["slug"]
    admin.post(f"{QUIZZES}/{slug}/start")
    gone = address(ana)

    assert admin.delete(gone).status_code == 204
    assert ana.get("/api/me").json() is None
    assert admin.get(f"{DAILY}/leaderboard").json()["rows"] == []
    assert admin.get(f"{QUIZZES}/{slug}").status_code == 404
    for table in (Attempt, QuizScore, Quiz):
        assert session.scalar(select(func.count()).select_from(table)) == 0
    assert session.scalars(select(User.username)).all() == ["boss"]
    assert admin.delete(gone).status_code == 404


def test_nobody_else_can(player, admin, browser):
    ana, ben = player("ana"), player("ben")
    name = {"display_name": "Silly"}

    assert not ana.get(address(ben, "/api")).json()["can_manage"]
    for other, status in ((ana, 403), (browser(), 401)):
        assert other.patch(address(ben), json=name).status_code == status
        assert other.delete(address(ben)).status_code == status
    assert ben.get("/api/me").json()["display_name"] == "The ben"
    # Nor another site, through the admin's browser.
    headers = {"Sec-Fetch-Site": "cross-site"}
    assert admin.delete(address(ben), headers=headers).status_code == 403


def test_the_admin_uses_the_account_page_for_their_own(admin):
    assert not admin.get(address(admin, "/api")).json()["can_manage"]
    assert admin.delete(address(admin)).status_code == 409
    assert admin.get("/api/me").json() is not None


def test_without_an_admin_nobody_is(player, monkeypatch):
    ana, ben = player("ana"), player("ben")
    monkeypatch.setattr(settings, "admin_username", "")

    assert ana.delete(address(ben)).status_code == 403
