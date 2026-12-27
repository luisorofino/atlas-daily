"""A quiz is a recipe: it says which places to name, not how to play.

Only solve() turns a recipe into its answers, so the form, the game and the scores always
agree. A new way to choose places is a field in Recipe and a step in solve().
"""

import unicodedata
from collections.abc import Callable
from functools import cache
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models import Place, PlaceName

# A place with its words in the language of the quiz.
Named = tuple[Place, PlaceName]


class Part(BaseModel):
    # Refuse what we don't know: it would be a mistake that nobody notices.
    model_config = ConfigDict(extra="forbid")


class Words(Part):
    """Only places with these letters in their name or in one of their capitals."""

    field: Literal["name", "capital"]
    how: Literal["starts", "contains"]
    text: Annotated[str, Field(min_length=1, max_length=30)]

    @field_validator("text")
    @classmethod
    def has_letters(cls, text: str) -> str:
        # Without letters every place would fit. Postgres refuses invisible signs.
        if not text.isprintable() or not plain(text):
            raise ValueError("There are no letters to look for")
        return text


class Cut(Part):
    """Only the first few, such as the 20 with the most people."""

    by: Literal["population", "area"]
    order: Literal["most", "least"]
    count: Annotated[int, Field(ge=1, le=300)]


class Recipe(Part):
    categories: list[Literal["sovereign", "dependency", "unrecognised"]] = []
    regions: list[Literal["Africa", "Americas", "Asia", "Europe", "Oceania"]] = []
    # Instead of all of the above and below: the codes of the right answers, by hand.
    picked: Annotated[list[str], Field(max_length=300)] | None = None
    words: Words | None = None
    cut: Cut | None = None
    # What the player types, and what they see.
    answer: Literal["name", "capital"]
    # "none" only says how many are found.
    clue: Literal["list", "map", "flag", "shape", "capital", "none"]

    @model_validator(mode="after")
    def makes_sense(self) -> Recipe:
        if self.picked is not None and (self.words or self.cut):
            raise ValueError("Places picked by hand can't be filtered")
        if self.answer == self.clue:
            raise ValueError("The clue would be the answer")
        return self


@cache
def name_key(text: str) -> str:
    """plain() for our own names. There are few, and listing the quizzes uses them often."""
    return plain(text)


def plain(text: str) -> str:
    """Lower case, without accents, and with spaces instead of any other sign."""
    text = unicodedata.normalize("NFD", text.lower())
    letters = (c for c in text if not unicodedata.combining(c))
    return " ".join("".join(c if c.isalnum() else " " for c in letters).split())


# What a place needs to be in a quiz with that clue. The others only need to exist.
NEEDS: dict[str, Callable[[Named], bool]] = {
    "flag": lambda named: named[0].ask_flag,  # or the flag would be another country's
    "shape": lambda named: named[0].shape is not None,
    "capital": lambda named: bool(named[1].capitals),
}


def has_words(named: Named, words: Words) -> bool:
    place = named[1]
    texts = [place.name] if words.field == "name" else place.capitals
    wanted = plain(words.text)
    if words.how == "starts":
        return any(name_key(text).startswith(wanted) for text in texts)
    return any(wanted in name_key(text) for text in texts)


def solve(recipe: Recipe, places: list[Named]) -> list[str]:
    """The codes of the right answers: in order if there is a cut, else by name."""
    if recipe.picked is not None:
        found = [named for named in places if named[0].code in recipe.picked]
    else:
        found = [
            named
            for named in places
            if named[0].category in recipe.categories
            and (not recipe.regions or named[0].region in recipe.regions)
        ]
    for part in (recipe.answer, recipe.clue):
        found = [named for named in found if NEEDS.get(part, lambda _: True)(named)]
    if recipe.words:
        found = [named for named in found if has_words(named, recipe.words)]
    found.sort(key=lambda named: name_key(named[1].name))
    if cut := recipe.cut:
        found = [named for named in found if getattr(named[0], cut.by) is not None]
        sign = -1 if cut.order == "most" else 1
        found.sort(key=lambda named: sign * getattr(named[0], cut.by))
        found = found[: cut.count]
    return [place.code for place, _ in found]
