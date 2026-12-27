from sqlalchemy import text

from app.db import get_session


def test_connects_to_postgres():
    session = next(get_session())

    assert session.execute(text("SELECT 1")).scalar_one() == 1
    session.close()
