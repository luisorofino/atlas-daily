"""Making questions: which places to ask about, and which options to offer.

withOptions in frontend/src/questions.ts follows the same rules for the practice.
"""

import json
import re
import unicodedata
from pathlib import Path
from random import Random

from app.models import Place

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
    if place.category == "sovereign":
        return place.ask_capital_daily
    return place.ask_capital


def answer_to(kind: str, place: Place) -> str:
    if kind == "map":
        return place.code
    return place.name if kind == "flag" else place.capitals[0]


def together(groups: list[list[str]], a: Place, b: Place) -> bool:
    return any(a.code in group and b.code in group for group in groups)


def fair_wrong_answer(kind: str, place: Place, other: Place) -> bool:
    """Whether the other place is certainly wrong, and can be told apart."""
    if other.code == place.code:
        return False
    if kind == "flag":
        same = other.flag == place.flag
        return not (same or together(SIMILAR["alike_flags"], place, other))
    return other.ask_capital and not together(SIMILAR["disputed"], place, other)


def distance(a: Place, b: Place) -> int:
    """Lower is a better wrong answer, because it is closer to the right one."""
    if a.region != b.region:
        return 2
    return 0 if a.subregion == b.subregion else 1


def make_options(
    kind: str, place: Place, pool: list[Place], random: Random
) -> list[str]:
    """The right answer and up to three wrong ones, in random order."""
    if kind == "map":
        return []  # the whole map is the choice
    answer = answer_to(kind, place)
    allowed = [other for other in pool if fair_wrong_answer(kind, place, other)]
    random.shuffle(allowed)
    # Sorting keeps the shuffled order among places that are equally close.
    allowed.sort(key=lambda other: distance(place, other))

    # Texts that would read as right, or that are on the list already.
    right = [answer] if kind == "flag" else place.capitals
    taken = {answer_key(text) for text in right}
    options = [answer]
    for other in allowed:
        if len(options) > WRONG_OPTIONS:
            break
        text = answer_to(kind, other)
        if answer_key(text) not in taken:
            taken.add(answer_key(text))
            options.append(text)
    random.shuffle(options)
    return options
