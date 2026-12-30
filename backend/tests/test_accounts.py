from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select, update

from app import accounts
from app.accounts import COOKIE
from app.config import settings
from app.db import SessionLocal
from app.main import app
from app.models import LoginSession, User

PASSWORD = "plum tractor violin"
NEW_PASSWORD = "seven quiet lanterns"
ANA = {
    "invite": "come in",
    "username": "Ana.G",
    "display_name": "Ana  Banana",
    "password": PASSWORD,
}


@pytest.fixture
def ana(browser):
    """A browser where Ana has just signed up."""
    client = browser()
    response = client.post("/api/auth/signup", json=ANA)
    assert response.status_code == 201
    client.code = response.json()["recovery_code"]
    return client


def log_in(client, password=PASSWORD, username="ana.g"):
    data = {"username": username, "password": password}
    return client.post("/api/auth/login", json=data)


def test_signing_up_logs_in(ana):
    account = {"username": "ana.g", "display_name": "Ana Banana", "language": None}

    seen = ana.get("/api/me").json()
    assert seen.pop("id") > 0
    assert seen == account
    assert len(ana.code) == 29


def test_nothing_secret_is_stored_as_it_is(ana, session):
    user = session.scalars(select(User)).one()
    login = session.scalars(select(LoginSession)).one()

    assert user.password_hash.startswith("$argon2id$v=19$m=19456,t=2,p=1$")
    assert user.recovery_hash.startswith("$argon2id$")
    assert login.key_hash != ana.cookies[COOKIE]


def test_the_cookie_is_protected(browser, ana):
    cookie = log_in(browser()).headers["set-cookie"]

    assert cookie.startswith("__Host-session=")
    for part in ("HttpOnly", "Secure", "SameSite=strict", "Path=/", "Max-Age=2592000"):
        assert part in cookie
    assert "Domain" not in cookie


@pytest.mark.parametrize(
    ("change", "status", "message"),
    [
        ({"invite": "wrong"}, 403, "invite code"),
        ({"invite": "cóme in"}, 403, "invite code"),
        ({"username": "an"}, 422, "username needs"),
        ({"username": "ana g"}, 422, "username needs"),
        ({"username": "añá"}, 422, "username needs"),
        ({"display_name": " a "}, 422, "display name needs"),
        ({"display_name": "<b>Ana</b>"}, 422, "display name needs"),
        ({"display_name": "Ana\u202e\0"}, 422, "display name needs"),
        ({"display_name": "..."}, 422, "display name needs"),
        ({"display_name": "Ana\u3164"}, 422, "display name needs"),  # shows nothing
        ({"display_name": "\u0410na"}, 422, "display name needs"),  # not a Latin A
        ({"display_name": "ANA.G"}, 422, "different from your username"),
        ({"password": "short one"}, 422, "at least 10"),
        ({"password": "a" * 129}, 422, "at most 128"),
        ({"password": "password123"}, 422, "easy to guess"),
        ({"password": "1234567890"}, 422, "easy to guess"),
        ({"password": "aaaaaaaaaaaaaaaa"}, 422, "easy to guess"),
        ({"password": "Ana Banana1"}, 422, "easy to guess"),
    ],
)
def test_sign_up_is_refused(browser, session, change, status, message):
    response = browser().post("/api/auth/signup", json=ANA | change)

    assert response.status_code == status
    assert message in response.json()["detail"]
    assert session.scalar(select(func.count()).select_from(User)) == 0


def test_sign_up_is_closed_without_an_invite_code(browser, monkeypatch):
    monkeypatch.setattr(settings, "invite_code", "")

    response = browser().post("/api/auth/signup", json=ANA | {"invite": ""})
    assert response.status_code == 403


@pytest.mark.parametrize(
    ("setting", "invite_code", "mode", "status"),
    [
        ("open", "come in", "open", 201),
        ("open", "", "open", 201),
        ("invite", "come in", "invite", 403),
        ("invite", "", "closed", 403),
        ("closed", "come in", "closed", 403),
    ],
)
def test_who_can_sign_up(browser, monkeypatch, setting, invite_code, mode, status):
    monkeypatch.setattr(settings, "sign_up", setting)
    monkeypatch.setattr(settings, "invite_code", invite_code)
    data = {key: value for key, value in ANA.items() if key != "invite"}

    assert browser().get("/api/auth/signup").json() == {"mode": mode}
    assert browser().post("/api/auth/signup", json=data).status_code == status


def test_there_is_a_limit_of_new_accounts(browser, ana, session, monkeypatch):
    monkeypatch.setattr(accounts, "MOST_NEW", 1)
    bea = ANA | {"username": "bea.l", "display_name": "Bea"}

    assert browser().post("/api/auth/signup", json=bea).status_code == 429
    assert log_in(browser()).status_code == 200
    # An hour later there is room again.
    session.execute(
        update(User).values(created_at=User.created_at - timedelta(hours=1))
    )
    assert browser().post("/api/auth/signup", json=bea).status_code == 201


def test_a_flood_of_sign_ups_does_not_stop_logins(browser, ana, monkeypatch):
    monkeypatch.setattr(accounts.sign_ups, "most", 2)

    data = ANA | {"invite": "guess"}
    answers = [
        browser().post("/api/auth/signup", json=data).status_code for _ in range(3)
    ]
    assert answers[-1] == 429
    assert log_in(browser()).status_code == 200


def test_nobody_can_become_the_admin_by_signing_up(browser, monkeypatch):
    monkeypatch.setattr(settings, "admin_username", "ana.g")

    assert browser().post("/api/auth/signup", json=ANA).status_code == 409


@pytest.mark.parametrize(
    "mistake", [{"password": "short"}, {"display_name": ""}, {"display_name": "ana.g"}]
)
def test_signing_up_does_not_reveal_the_admin(browser, ana, monkeypatch, mistake):
    """A mistake gets the same answer for the admin's name as for any other that is taken."""
    before = browser().post("/api/auth/signup", json=ANA | mistake)
    monkeypatch.setattr(settings, "admin_username", "ana.g")
    after = browser().post("/api/auth/signup", json=ANA | mistake)

    assert before.status_code == after.status_code == 422
    assert before.json() == after.json()


def test_one_visitor_cannot_use_up_the_tries_of_everyone(browser, ana, monkeypatch):
    most = accounts.one_visitor.most
    monkeypatch.setattr(accounts.heavy_work, "most", most + 1)
    flood = {"X-Forwarded-For": "203.0.113.7"}
    answers = [
        browser()
        .post(
            "/api/auth/login",
            json={"username": f"user{n}", "password": "x"},
            headers=flood,
        )
        .status_code
        for n in range(most + 5)
    ]

    assert answers == [401] * most + [429] * 5
    assert log_in(browser()).status_code == 200


@pytest.mark.parametrize(
    ("change", "taken"),
    [
        ({"username": "ANA.G", "display_name": "Bea"}, "username"),
        ({"username": "display_name", "display_name": "ana banana"}, "display name"),
    ],
)
def test_names_are_unique_whatever_their_capitals(browser, ana, change, taken):
    response = browser().post("/api/auth/signup", json=ANA | change)

    assert response.status_code == 409
    assert response.json()["detail"] == f"That {taken} is taken."


def test_logging_in(browser, ana):
    client = browser()
    assert client.get("/api/me").json() is None

    assert log_in(client, username=" ANA.G ").status_code == 200
    assert client.get("/api/me").json()["display_name"] == "Ana Banana"


def test_a_wrong_login_does_not_say_what_was_wrong(browser, ana):
    wrong_password = log_in(browser(), password="not the password")
    no_such_user = log_in(browser(), username="nobody")
    strange = log_in(browser(), username="\0")

    assert wrong_password.status_code == no_such_user.status_code == 401
    assert wrong_password.json() == no_such_user.json() == strange.json()


def test_guessing_is_stopped_from_any_address(browser, ana):
    for number in range(accounts.guesses.most):
        headers = {"X-Forwarded-For": f"203.0.113.{number}"}
        guess = {"username": "ana.g", "password": f"guess {number}"}
        response = browser().post("/api/auth/login", json=guess, headers=headers)
        assert response.status_code == 401

    # Even the right password has to wait now. Other people don't.
    refused = log_in(browser())
    assert refused.status_code == 429
    assert "Try again in 15 minutes." in refused.json()["detail"]
    assert log_in(browser(), username="bea").status_code == 401
    # Ana is still logged in where she was, and her recovery code works.
    assert ana.get("/api/me").json() is not None
    data = {"username": "ana.g", "recovery_code": ana.code, "password": NEW_PASSWORD}
    assert browser().post("/api/auth/recover", json=data).status_code == 200
    assert log_in(browser(), NEW_PASSWORD).status_code == 200


def test_there_is_a_limit_for_everyone_together(browser, monkeypatch):
    monkeypatch.setattr(accounts.heavy_work, "most", 2)

    answers = [log_in(browser(), username=f"user{n}").status_code for n in range(3)]
    assert answers == [401, 401, 429]


def test_logging_out_also_stops_a_copied_cookie(browser, ana):
    thief = browser()
    thief.cookies.set(COOKIE, ana.cookies[COOKIE], domain="testserver.local")
    assert thief.get("/api/me").json() is not None

    assert ana.post("/api/auth/logout").status_code == 204
    assert COOKIE not in ana.cookies
    assert ana.get("/api/me").json() is None
    assert thief.get("/api/me").json() is None


def test_sessions_end_by_themselves(browser, ana, session):
    past = datetime.now(UTC) - timedelta(seconds=1)
    session.execute(update(LoginSession).values(expires_at=past))

    assert ana.get("/api/me").json() is None
    # The next login cleans up.
    log_in(browser())
    assert session.scalar(select(func.count()).select_from(LoginSession)) == 1


def test_recovering_with_the_code(browser, ana):
    other = browser()
    code = ana.code.lower().replace("-", " ")
    data = {"username": "ana.g", "recovery_code": code, "password": NEW_PASSWORD}
    wrong = data | {"recovery_code": "A" * 24}
    assert other.post("/api/auth/recover", json=wrong).status_code == 401
    weak = data | {"password": "password123"}
    assert other.post("/api/auth/recover", json=weak).status_code == 422

    response = other.post("/api/auth/recover", json=data)
    assert response.status_code == 200
    assert response.json()["recovery_code"] != ana.code
    assert other.get("/api/me").json() is not None
    # Everything from before is over: the session, the password and the code.
    assert ana.get("/api/me").json() is None
    assert log_in(browser()).status_code == 401
    assert browser().post("/api/auth/recover", json=data).status_code == 401
    assert log_in(browser(), NEW_PASSWORD).status_code == 200


def test_changing_the_password(browser, ana):
    other = browser()
    log_in(other)
    wrong = {"current": "wrong", "password": NEW_PASSWORD}
    assert ana.post("/api/me/password", json=wrong).status_code == 403

    data = {"current": PASSWORD, "password": NEW_PASSWORD}
    assert ana.post("/api/me/password", json=data).status_code == 204
    assert ana.get("/api/me").json() is not None
    assert other.get("/api/me").json() is None
    assert log_in(browser()).status_code == 401
    assert log_in(browser(), NEW_PASSWORD).status_code == 200


def test_changing_the_display_name(browser, ana):
    bea = browser()
    data = ANA | {"username": "bea.l", "display_name": "Bea"}
    assert bea.post("/api/auth/signup", json=data).status_code == 201

    taken = bea.patch("/api/me", json={"display_name": "ANA banana"})
    assert taken.status_code == 409
    # Your own name with other capitals is fine.
    changed = bea.patch("/api/me", json={"display_name": "BEA"})
    assert changed.json()["display_name"] == "BEA"


def test_deleting_your_account(browser, ana, session):
    phone = browser()
    log_in(phone)
    wrong = ana.post("/api/me/delete", json={"password": "not the password"})
    assert wrong.status_code == 403
    assert ana.get("/api/me").json() is not None

    assert ana.post("/api/me/delete", json={"password": PASSWORD}).status_code == 204
    assert COOKIE not in ana.cookies
    assert phone.get("/api/me").json() is None
    assert log_in(browser()).status_code == 401
    assert session.scalar(select(func.count()).select_from(LoginSession)) == 0
    # The names are free again.
    assert browser().post("/api/auth/signup", json=ANA).status_code == 201


def test_the_language_follows_the_account(browser, ana):
    assert ana.put("/api/me/language", json={"language": "es"}).status_code == 200
    phone = browser()
    assert log_in(phone).json()["language"] == "es"
    assert phone.get("/api/me").json()["language"] == "es"
    for wrong in ("xx", "", "../en"):
        assert ana.put("/api/me/language", json={"language": wrong}).status_code == 422
    assert ana.get("/api/me").json()["language"] == "es"


def test_some_things_need_a_login(browser):
    client = browser()
    data = {"current": PASSWORD, "password": NEW_PASSWORD}

    assert client.patch("/api/me", json={"display_name": "Eve"}).status_code == 401
    assert client.post("/api/me/password", json=data).status_code == 401
    assert client.post("/api/me/delete", json=data).status_code == 401
    assert client.put("/api/me/language", json={"language": "es"}).status_code == 401
    client.cookies.set(COOKIE, "made up", domain="testserver.local")
    assert client.get("/api/me").json() is None


def test_other_sites_cannot_act_for_the_visitor(ana):
    headers = {"Sec-Fetch-Site": "cross-site"}

    assert ana.post("/api/auth/logout", headers=headers).status_code == 403
    assert ana.get("/api/me").json() is not None


def test_huge_requests_are_refused(browser):
    def pieces():  # sent bit by bit, without saying the size first
        for _ in range(30):
            yield b" " * 1000

    json_type = {"Content-Type": "application/json"}
    assert log_in(browser(), password="a" * 20_000).status_code == 413
    response = browser().post("/api/auth/login", content=pieces(), headers=json_type)
    assert response.status_code == 413


@pytest.mark.parametrize(
    "body",
    [
        '{"password": "do not repeat this"}',
        '{"username": "ana", "password": "do not repeat this\\ud800"}',
        '{"username": "ana", "password": NaN}',
        '{"username": "ana", "password": "' + "do not repeat this" * 50 + '"}',
        "do not repeat this",
    ],
)
def test_invalid_requests_are_not_repeated(browser, body):
    json_type = {"Content-Type": "application/json"}
    response = browser().post("/api/auth/login", content=body, headers=json_type)

    assert response.status_code == 422
    assert response.json() == {"detail": "Some fields are missing or not valid."}


def test_answers_about_accounts_are_never_kept(ana):
    assert ana.get("/api/me").headers["Cache-Control"] == "no-store"


@pytest.fixture
def real_ana(migrated_database, monkeypatch):
    """Ana in the real test database, because these tests need two connections."""
    monkeypatch.setattr(settings, "invite_code", "come in")
    client = TestClient(app, base_url="https://testserver")
    response = client.post("/api/auth/signup", json=ANA)
    client.code = response.json()["recovery_code"]
    yield client
    with SessionLocal.begin() as session:
        session.execute(delete(User))


def recover_during(monkeypatch, client):
    """Ana recovers her account while the next password or code is being checked."""
    really_right = accounts.is_right

    def slow(stored, password):
        monkeypatch.setattr(accounts, "is_right", really_right)
        answer = really_right(stored, password)
        data = {"username": "ana.g", "password": NEW_PASSWORD}
        data["recovery_code"] = client.code
        assert client.post("/api/auth/recover", json=data).status_code == 200
        return answer

    monkeypatch.setattr(accounts, "is_right", slow)


@pytest.mark.parametrize("action", ["log in", "change password", "recover"])
def test_the_old_password_or_code_loses_against_a_recovery(
    real_ana, monkeypatch, action
):
    thief = TestClient(app, base_url="https://testserver")
    assert log_in(thief).status_code == 200
    recover_during(monkeypatch, real_ana)

    if action == "log in":
        response = log_in(thief)
    elif action == "change password":
        data = {"current": PASSWORD, "password": "the thief was here"}
        response = thief.post("/api/me/password", json=data)
    else:
        data = {"username": "ana.g", "password": "the thief was here"}
        data["recovery_code"] = real_ana.code
        response = thief.post("/api/auth/recover", json=data)

    assert response.status_code in (401, 403)
    assert thief.get("/api/me").json() is None
    assert real_ana.get("/api/me").json() is not None
    assert log_in(thief, NEW_PASSWORD).status_code == 200
