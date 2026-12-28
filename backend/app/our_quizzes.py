"""Our own quizzes, the same in every language.

To add one, add it to the list. At every start, load_quizzes.py copies them to the
database. They can't use "words": the answers would be different in each language.
"""

from dataclasses import dataclass

from app.models import Difficulty
from app.recipes import Cut, Recipe


@dataclass(frozen=True)
class OurQuiz:
    # Used in addresses and in the database. Never change it once people have played.
    slug: str
    title: dict[str, str]  # by language, in all of them
    seconds: int
    difficulty: Difficulty
    recipe: Recipe


COUNTRIES = ["sovereign"]


OUR_QUIZZES = [
    OurQuiz(
        "countries-map",
        {"en": "Every country on the map", "es": "Todos los países en el mapa"},
        15 * 60,
        "hard",
        Recipe(categories=COUNTRIES, answer="name", clue="map"),
    ),
    OurQuiz(
        "capitals-map",
        {"en": "Every capital on the map", "es": "Todas las capitales en el mapa"},
        20 * 60,
        "extreme",
        Recipe(categories=COUNTRIES, answer="capital", clue="map"),
    ),
    OurQuiz(
        "countries-list",
        {"en": "Every country, without a map", "es": "Todos los países, sin mapa"},
        15 * 60,
        "hard",
        Recipe(categories=COUNTRIES, answer="name", clue="list"),
    ),
    OurQuiz(
        "countries-blind",
        {"en": "Every country, blind", "es": "Todos los países, a ciegas"},
        15 * 60,
        "extreme",
        Recipe(categories=COUNTRIES, answer="name", clue="none"),
    ),
    OurQuiz(
        "most-people",
        {
            "en": "The 20 countries with the most people",
            "es": "Los 20 países más poblados",
        },
        4 * 60,
        "easy",
        Recipe(
            categories=COUNTRIES,
            cut=Cut(by="population", order="most", count=20),
            answer="name",
            clue="list",
        ),
    ),
    OurQuiz(
        "biggest",
        {"en": "The 20 biggest countries", "es": "Los 20 países más grandes"},
        4 * 60,
        "easy",
        Recipe(
            categories=COUNTRIES,
            cut=Cut(by="area", order="most", count=20),
            answer="name",
            clue="list",
        ),
    ),
    OurQuiz(
        "smallest",
        {"en": "The 20 smallest countries", "es": "Los 20 países más pequeños"},
        4 * 60,
        "hard",
        Recipe(
            categories=COUNTRIES,
            cut=Cut(by="area", order="least", count=20),
            answer="name",
            clue="list",
        ),
    ),
    OurQuiz(
        "africa-map",
        {"en": "Countries of Africa on the map", "es": "Países de África en el mapa"},
        6 * 60,
        "hard",
        Recipe(categories=COUNTRIES, regions=["Africa"], answer="name", clue="map"),
    ),
    OurQuiz(
        "europe-capitals",
        {"en": "Capitals of Europe", "es": "Capitales de Europa"},
        5 * 60,
        "medium",
        Recipe(categories=COUNTRIES, regions=["Europe"], answer="capital", clue="list"),
    ),
    OurQuiz(
        "asia-list",
        {"en": "Countries of Asia", "es": "Países de Asia"},
        5 * 60,
        "medium",
        Recipe(categories=COUNTRIES, regions=["Asia"], answer="name", clue="list"),
    ),
    OurQuiz(
        "americas-flags",
        {"en": "Flags of the Americas", "es": "Banderas de América"},
        5 * 60,
        "hard",
        Recipe(categories=COUNTRIES, regions=["Americas"], answer="name", clue="flag"),
    ),
    OurQuiz(
        "europe-shapes",
        {"en": "Countries of Europe by shape", "es": "Países de Europa por su silueta"},
        6 * 60,
        "medium",
        Recipe(categories=COUNTRIES, regions=["Europe"], answer="name", clue="shape"),
    ),
    OurQuiz(
        "dependencies-map",
        {"en": "Dependencies on the map", "es": "Territorios dependientes en el mapa"},
        8 * 60,
        "extreme",
        Recipe(categories=["dependency"], answer="name", clue="map"),
    ),
]
