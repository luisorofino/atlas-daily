import pytest

from app.languages import LANGUAGES
from app.spelling import SPELLING, answer_key, is_right


@pytest.mark.parametrize(
    ("text", "key"),
    [
        ("George Town", "georgetown"),
        ("São Tomé & Príncipe", "saotomeandprincipe"),
        ("The Bahamas", "bahamas"),
        ("Saint Lucia", "stlucia"),
    ],
)
def test_answer_key(text, key):
    assert answer_key(text) == key


def test_every_language_has_its_rules():
    assert sorted(SPELLING) == LANGUAGES


@pytest.mark.parametrize(
    ("kind", "code", "language", "typed", "right"),
    [
        ("shape", "US", "en", "usa", True),
        ("shape", "US", "es", "Estados Unidos", True),
        ("shape", "ES", "es", "espana", True),
        # Only the language of the page counts.
        ("shape", "DE", "en", "Germany", True),
        ("shape", "DE", "es", "Germany", False),
        ("shape", "BS", "es", "las bahamas", True),
        ("shape", "TT", "es", "trinidad y tobago", True),
        ("shape", "TT", "es", "Trinidad & Tobago", True),
        # The spelling has to be exact, and an article is not a name.
        ("shape", "NG", "en", "Niger", False),
        ("shape", "ES", "en", "Spian", False),
        ("shape", "LA", "en", "os", False),
        ("shape", "ES", "es", "la", False),
        ("shape", "ES", "es", "?!", False),
        ("capital", "BO", "en", "lapaz", True),
        ("capital", "CU", "es", "habana", True),
        ("capital", "CU", "es", "Cuba", False),
    ],
)
def test_typed_answers(places, kind, code, language, typed, right):
    assert is_right(kind, places[code].names[language], typed) == right
