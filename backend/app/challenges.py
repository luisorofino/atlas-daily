"""The daily challenges there are.

To add one, add it to the list at the end. Its sets, attempts, leaderboard and streak
are kept apart from the others by its slug, so nothing else has to change, unless it
needs a new kind of question.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Part:
    """Some of the questions of a challenge."""

    kind: str  # "flag" or "capital"
    count: int
    # Where the places come from, both the ones asked about and the wrong answers.
    categories: tuple[str, ...] = ("sovereign",)


@dataclass(frozen=True)
class Challenge:
    # Used in addresses and in the database. Never change it once people have played.
    slug: str
    name: str
    description: str
    parts: tuple[Part, ...]

    @property
    def length(self) -> int:
        return sum(part.count for part in self.parts)


CHALLENGES = {
    challenge.slug: challenge
    for challenge in [
        Challenge(
            slug="classic",
            name="Daily",
            description="5 flags and 5 capitals, the same for everyone.",
            parts=(Part("flag", 5), Part("capital", 5)),
        ),
    ]
}
