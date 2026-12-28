"""Nothing is left without a translation."""

import ast
from pathlib import Path

import pytest

from app.challenges import CHALLENGES
from app.languages import LANGUAGES, MESSAGES, message, translate
from app.our_quizzes import OUR_QUIZZES

APP = Path(__file__).resolve().parent.parent / "app"
OTHERS = [language for language in LANGUAGES if language != "en"]


def texts_in(node):
    """The texts written directly in a piece of code."""
    return {
        part.value
        for part in ast.walk(node)
        if isinstance(part, ast.Constant) and isinstance(part.value, str)
    }


def all_messages():
    """Every text in our code that ends in a full stop and isn't a comment."""
    found = set()
    for file in APP.glob("*.py"):
        tree = ast.parse(file.read_text(encoding="utf-8"))
        comments = {
            node.value.value
            for node in ast.walk(tree)
            if isinstance(node, ast.Expr) and isinstance(node.value, ast.Constant)
        }
        # Those of the challenges have their translation next to them.
        if file.name != "challenges.py":
            texts = {text for text in texts_in(tree) if " " in text}
            found |= {text for text in texts - comments if text.endswith(".")}
    return found


def test_there_is_more_than_english():
    assert "es" in OTHERS
    assert MESSAGES.keys() == set(OTHERS)


@pytest.mark.parametrize("language", OTHERS)
def test_every_message_is_translated(language):
    messages = all_messages()
    assert len(messages) > 20
    assert MESSAGES[language].keys() == messages


def test_every_challenge_is_translated():
    for challenge in CHALLENGES.values():
        assert challenge.name.keys() == set(LANGUAGES)
        assert challenge.description.keys() == set(LANGUAGES)


def test_our_quizzes_are_translated():
    assert len(OUR_QUIZZES) >= 10
    for quiz in OUR_QUIZZES:
        assert quiz.title.keys() == set(LANGUAGES)
        # The answers would be different in each language.
        assert quiz.recipe.words is None


def test_values_are_filled_in_after_translating():
    wait = message("Too many attempts. Try again in {minutes} minutes.", minutes=3)
    assert translate("en", wait) == "Too many attempts. Try again in 3 minutes."
    assert translate("es", wait).endswith("en 3 minutos.")
    assert translate("es", "Not in the file") == "Not in the file"


def test_the_server_answers_in_the_language_of_the_page(browser):
    page = browser()
    assert (
        page.get("/api/daily/none?lang=es").json()["detail"] == "Este reto no existe."
    )
    assert (
        page.get("/api/daily/none").json()["detail"] == "This challenge doesn’t exist."
    )
    answer = page.post("/api/auth/login?lang=es", json={})
    assert answer.json()["detail"] == "Faltan datos o alguno no es válido."
    overview = page.get("/api/daily?lang=es").json()
    assert [row["name"] for row in overview] == [
        "Clásico",
        "En el mapa",
        "Por su silueta",
    ]
