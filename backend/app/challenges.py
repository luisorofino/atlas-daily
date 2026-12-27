"""The daily challenges there are.

To add one, add it to the list at the end. Its sets, attempts, leaderboard and streak
are kept apart from the others by its slug, so nothing else has to change, unless it
needs a new kind of question.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Part:
    """Some of the questions of a challenge."""

    kind: str  # "flag", "capital" or "map"
    count: int
    # Where the places come from, both the ones asked about and the wrong answers.
    categories: tuple[str, ...] = ("sovereign",)


@dataclass(frozen=True)
class Challenge:
    # Used in addresses and in the database. Never change it once people have played.
    slug: str
    # By language. A new challenge needs both in all of them.
    name: dict[str, str]
    description: dict[str, str]
    parts: tuple[Part, ...]

    @property
    def kinds(self) -> list[str]:
        return list(dict.fromkeys(part.kind for part in self.parts))

    @property
    def length(self) -> int:
        return sum(part.count for part in self.parts)


CHALLENGES = {
    challenge.slug: challenge
    for challenge in [
        Challenge(
            slug="classic",
            name={"en": "Classic", "es": "Clásico"},
            description={
                "en": "5 flags and 5 capitals, the same for everyone.",
                "es": "5 banderas y 5 capitales, las mismas para todos.",
            },
            parts=(Part("flag", 5), Part("capital", 5)),
        ),
        Challenge(
            slug="map",
            name={"en": "On the map", "es": "En el mapa"},
            description={
                "en": "Find 10 places on the map: countries, territories and "
                "unrecognised places.",
                "es": "Encuentra 10 lugares en el mapa: países, territorios y "
                "lugares no reconocidos.",
            },
            # Some of each. Only 8 places are unrecognised, so with more than one a day
            # they would come back very often.
            parts=(
                Part("map", 7, ("sovereign",)),
                Part("map", 2, ("dependency",)),
                Part("map", 1, ("unrecognised",)),
            ),
        ),
    ]
}
