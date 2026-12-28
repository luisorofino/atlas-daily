"""Whether a typed answer is right.

typed.ts in the frontend follows the same rules for the practice. The words of each
language come from data/spelling.toml, for both.
"""

import json
import re
import unicodedata
from pathlib import Path

from app.models import PlaceName

SPELLING_FILE = Path(__file__).resolve().parent.parent / "data" / "spelling.json"
SPELLING = json.loads(SPELLING_FILE.read_text(encoding="utf-8"))


def answer_key(text: str, ampersand: str = "and") -> str:
    """What is left when capital letters, accents, spaces and punctuation don't matter.

    Makes "George Town" the same as "Georgetown".
    """
    text = text.replace("&", f" {ampersand} ")
    text = unicodedata.normalize("NFD", text).lower()
    letters = "".join(c for c in text if c.isalnum())  # drops the accents too
    return re.sub("^saint", "st", re.sub("^the", "", letters))


def is_same_name(typed: str, proper: str, language: str) -> bool:
    """With or without the article: "La Habana" is also "Habana".

    In what is typed it may be stuck to the name. In a proper name it may not, because
    "Laos" isn't "os".
    """
    rules = SPELLING[language]

    def without_article(text: str, gap: str) -> list[str]:
        starts = [article + gap for article in rules["articles"]]
        shorter = [text[len(s) :] for s in starts if text.lower().startswith(s)]
        return [text, *shorter]

    names = [answer_key(name, rules["and"]) for name in without_article(proper, " ")]
    keys = without_article(answer_key(typed, rules["and"]), "")
    return any(key in names for key in keys)


def is_right(kind: str, words: PlaceName, typed: str) -> bool:
    """Whether the player named the place, or one of its capitals, in that language."""
    if not answer_key(typed):
        return False
    if kind == "capital":
        accepted = words.capitals + words.capital_shortcuts
    else:
        accepted = [words.name, *words.name_shortcuts]
    return any(is_same_name(typed, name, words.language) for name in accepted)
