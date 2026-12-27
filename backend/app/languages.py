"""The languages the server can answer in.

The page says which one it wants with ?lang=es. data/languages/README.md explains how to
add one: it only takes new files, and the texts in challenges.py.
"""

import json
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends

NAMES_DIR = Path(__file__).resolve().parent.parent / "data" / "names"
MESSAGES_DIR = Path(__file__).resolve().parent / "messages"

DEFAULT = "en"
# There is a file with the names of the places for each language.
LANGUAGES = sorted(file.stem for file in NAMES_DIR.glob("*.json"))

# By language, and then by the English text. English itself needs no file.
MESSAGES: dict[str, dict[str, str]] = {
    file.stem: json.loads(file.read_text(encoding="utf-8"))
    for file in MESSAGES_DIR.glob("*.json")
}


def known_language(lang: str | None) -> str:
    """The language asked for, or English if we don't have it."""
    return lang if lang in LANGUAGES else DEFAULT


def chosen_language(lang: str = DEFAULT) -> str:
    return known_language(lang)


# For an endpoint: the value of ?lang= in the address.
ChosenLanguage = Annotated[str, Depends(chosen_language)]


def message(text: str, **values: Any) -> tuple[str, dict[str, Any]]:
    """A message with values to fill in, such as message("Wait {minutes}.", minutes=2).

    It is filled in after translating it. A text without values needs no message().
    """
    return text, values


def translate(language: str, detail: str | tuple[str, dict[str, Any]]) -> str:
    """The message in that language, or in English if there is no translation."""
    text, values = detail if isinstance(detail, tuple) else (detail, {})
    text = MESSAGES.get(language, {}).get(text, text)
    return text.format(**values) if values else text
