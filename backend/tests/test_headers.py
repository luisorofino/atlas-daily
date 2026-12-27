from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_answers_have_safe_defaults():
    headers = client.get("/api/health").headers

    assert headers["X-Content-Type-Options"] == "nosniff"
    assert headers["Content-Security-Policy"].startswith("default-src 'none'")
    assert headers["Cache-Control"] == "no-store"


def test_the_documentation_page_is_off_unless_asked_for():
    assert client.get("/api/docs").status_code == 404
    assert client.get("/api/openapi.json").status_code == 404
