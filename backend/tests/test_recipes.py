import pytest
from pydantic import ValidationError
from sqlalchemy import select

from app.models import Place, PlaceName
from app.our_quizzes import OUR_QUIZZES
from app.recipes import Recipe, solve


@pytest.fixture
def answers(session, places):
    """Solves a recipe with the real places."""

    def find(language="en", **recipe):
        recipe = {
            "categories": ["sovereign"],
            "answer": "name",
            "clue": "list",
        } | recipe
        query = select(Place, PlaceName).join(PlaceName)
        query = query.where(PlaceName.language == language)
        found = [(place, name) for place, name in session.execute(query)]
        return solve(Recipe(**recipe), found)

    return find


def test_categories_and_regions(answers):
    assert len(answers()) == 195
    assert len(answers(categories=["dependency", "unrecognised"])) == 57
    assert len(answers(regions=["Africa"])) == 54
    assert answers(categories=[]) == []


def test_a_cut_puts_them_in_order(answers):
    most = answers(cut={"by": "population", "order": "most", "count": 3})
    assert most == ["IN", "CN", "US"]
    small = answers(cut={"by": "area", "order": "least", "count": 2})
    assert small == ["VA", "MC"]
    # The cut comes after the region.
    assert answers(
        regions=["Europe"], cut={"by": "area", "order": "most", "count": 2}
    ) == ["RU", "UA"]


def test_words_follow_the_language(answers):
    starts = {"field": "name", "how": "starts", "text": "l"}
    assert answers(words=starts)[:3] == ["LA", "LV", "LB"]
    assert "DE" in answers("es", words=starts | {"text": "ALE"})  # Alemania
    # Accents don't matter, and any of the capitals counts.
    assert answers("es", words=starts | {"text": "etiopia"}) == ["ET"]
    capital = {"field": "capital", "how": "contains", "text": "paz"}
    assert "BO" in answers(answer="capital", words=capital)
    every = ["sovereign", "dependency", "unrecognised"]
    saints = {"field": "capital", "how": "contains", "text": "saint"}
    assert "RE" in answers(categories=every, words=saints)


def test_picked_by_hand(answers):
    assert answers(categories=[], picked=["ES", "BR", "XK"]) == ["BR", "XK", "ES"]
    assert answers(categories=[], picked=[]) == []


def test_leaves_out_what_cannot_be_shown_or_answered(answers):
    # Réunion uses France's flag, and Nauru's outline is only a blob.
    assert answers(picked=["RE", "ES"], clue="flag") == ["ES"]
    assert answers(picked=["NR", "ES"], clue="shape") == ["ES"]
    with_capital = answers(categories=["dependency"], answer="capital")
    assert 0 < len(with_capital) <= len(answers(categories=["dependency"]))


@pytest.mark.parametrize(
    "wrong",
    [
        {"clue": "smell"},
        {"answer": "capital", "clue": "capital"},
        {"categories": ["kingdom"]},
        {"picked": ["ES"], "cut": {"by": "area", "order": "most", "count": 1}},
        {"cut": {"by": "area", "order": "most", "count": 0}},
        {"cut": {"by": "id", "order": "most", "count": 1}},
        {"words": {"field": "name", "how": "starts", "text": ""}},
        {"words": {"field": "name", "how": "starts", "text": "."}},
        {"words": {"field": "name", "how": "starts", "text": "a\0"}},
        {"extra": 1},
    ],
)
def test_refuses_a_recipe_that_makes_no_sense(wrong):
    with pytest.raises(ValidationError):
        Recipe(
            **({"categories": ["sovereign"], "answer": "name", "clue": "list"} | wrong)
        )


def test_ours_have_the_answers_their_titles_promise(answers):
    counts = {}
    for quiz in OUR_QUIZZES:
        english, spanish = (
            answers(language, **quiz.recipe.model_dump()) for language in ("en", "es")
        )
        assert set(english) == set(spanish)
        counts[quiz.slug] = len(english)
    assert len(counts) == len(OUR_QUIZZES)  # no slug twice
    assert counts["countries-map"] == counts["capitals-map"] == 195
    assert counts["most-people"] == counts["biggest"] == counts["smallest"] == 20
    assert counts["africa-map"] == 54
    assert counts["dependencies-map"] == 49
    assert min(counts.values()) >= 20
