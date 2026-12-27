"""Making questions: which places to ask about, and which options to offer.

withOptions in frontend/src/questions.ts follows the same rules for the practice.
"""

import json
import re
import unicodedata
from pathlib import Path
from random import Random

from app.models import Place, PlaceName

SIMILAR_FILE = Path(__file__).resolve().parent.parent / "data" / "similar.json"
SIMILAR = json.loads(SIMILAR_FILE.read_text(encoding="utf-8"))

WRONG_OPTIONS = 3


def answer_key(text: str) -> str:
    """What is left when capital letters, accents, spaces and punctuation don't matter.

    Makes "George Town" the same as "Georgetown". answerKey in typed.ts does the same.
    """
    text = unicodedata.normalize("NFD", text.replace("&", " and ").lower())
    letters = "".join(c for c in text if c.isalnum())  # drops the accents too
    return re.sub("^saint", "st", re.sub("^the", "", letters))


def can_ask(kind: str, place: Place) -> bool:
    if kind == "map":
        return True  # every place has a shape or a dot
    if kind == "flag":
        return place.ask_flag
    # Only countries have the stricter rule for the daily.
    if place.category == "sovereign" and not place.ask_capital_daily:
        return False
    return has_fair_capital(place)


def has_fair_capital(place: Place) -> bool:
    """Whether there is a capital, and the name doesn't give it away.

    In no language: everyone plays the same daily, each in their own.
    """
    return all(words.ask_capital for words in place.names.values())


def answer_texts(kind: str, words: PlaceName) -> list[str]:
    """The right answers about a place in one language. The first one is expected."""
    return [words.name] if kind == "flag" else words.capitals


def together(groups: list[list[str]], a: Place, b: Place) -> bool:
    return any(a.code in group and b.code in group for group in groups)


def fair_wrong_answer(kind: str, place: Place, other: Place) -> bool:
    """Whether the other place is certainly wrong, and can be told apart."""
    if other.code == place.code:
        return False
    if kind == "flag":
        same = other.flag == place.flag
        return not (same or together(SIMILAR["alike_flags"], place, other))
    return has_fair_capital(other) and not together(SIMILAR["disputed"], place, other)


def distance(a: Place, b: Place) -> int:
    """Lower is a better wrong answer, because it is closer to the right one."""
    if a.region != b.region:
        return 2
    return 0 if a.subregion == b.subregion else 1


def make_options(
    kind: str, place: Place, pool: list[Place], random: Random
) -> list[str]:
    """The codes of the right place and up to three wrong ones, in random order.

    Codes, because the words depend on the language of each player.
    """
    if kind == "map":
        return []  # the whole map is the choice
    allowed = [other for other in pool if fair_wrong_answer(kind, place, other)]
    random.shuffle(allowed)
    # Sorting keeps the shuffled order among places that are equally close.
    allowed.sort(key=lambda other: distance(place, other))

    # Texts that would read as right, or that are on the list already, in any language.
    taken = {
        (language, answer_key(text))
        for language, words in place.names.items()
        for text in answer_texts(kind, words)
    }
    options = [place.code]
    for other in allowed:
        if len(options) > WRONG_OPTIONS:
            break
        keys = {
            (language, answer_key(answer_texts(kind, words)[0]))
            for language, words in other.names.items()
        }
        if not keys & taken:
            taken |= keys
            options.append(other.code)
    random.shuffle(options)
    return options
