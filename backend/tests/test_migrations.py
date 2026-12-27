from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.db import engine

ALEMBIC = Config(Path(__file__).parent.parent / "alembic.ini")

# Two questions as they were saved before there were languages, and one from after.
# Georgetown is also the capital of a dependency here, to check that countries win.
OLD_SET = """
INSERT INTO places (id, code, category, region, subregion, flag, ask_flag,
                    ask_capital_daily, name)
VALUES (1, 'GY', 'sovereign', '', '', '', true, true, 'Guyana'),
       (2, 'PE', 'sovereign', '', '', '', true, true, 'Peru'),
       (3, 'AC', 'dependency', '', '', '', true, false, 'Ascension Island'),
       (4, 'ZA', 'sovereign', '', '', '', true, true, 'South Africa');
INSERT INTO capitals (place_id, name, position)
VALUES (3, 'Georgetown', 1), (1, 'Georgetown', 1), (2, 'Lima', 1),
       (4, 'Pretoria', 1), (4, 'Cape Town', 2);
INSERT INTO daily_sets (id, challenge, day) VALUES (1, 'classic', '2027-01-03');
INSERT INTO daily_questions (id, set_id, position, kind, place_id, options, answer)
VALUES (1, 1, 1, 'capital', 2, '{Pretoria,Georgetown,Lima}', 'Lima'),
       (2, 1, 2, 'flag', 1, '{Peru,Guyana,"South Africa"}', 'Guyana'),
       (3, 1, 3, 'flag', 4, '{ZA,PE}', 'ZA'),
       (4, 1, 4, 'map', 4, '{}', 'ZA');
INSERT INTO users (id, username, display_name, password_hash, recovery_hash)
VALUES (1, 'ana', 'The Ana', '', '');
INSERT INTO attempts (id, set_id, user_id, started_at, score) VALUES (1, 1, 1, now(), 1);
INSERT INTO answers (attempt_id, question_id, choice, is_right)
VALUES (1, 1, 'Georgetown', false), (1, 2, 'Guyana', true), (1, 3, 'PE', false),
       (1, 4, '', false);
"""


def test_old_sets_become_codes(migrated_database):
    command.downgrade(ALEMBIC, "0009")
    try:
        with engine.begin() as connection:
            connection.execute(text(OLD_SET))
        command.upgrade(ALEMBIC, "head")
        with engine.connect() as connection:
            query = "SELECT options, answer FROM daily_questions ORDER BY id"
            questions = [tuple(row) for row in connection.execute(text(query))]
            query = "SELECT choice FROM answers ORDER BY question_id"
            choices = connection.scalars(text(query)).all()
    finally:
        command.upgrade(ALEMBIC, "head")
        with engine.begin() as connection:
            connection.execute(text("DELETE FROM users"))
            connection.execute(text("DELETE FROM daily_sets"))
            connection.execute(text("DELETE FROM places"))

    assert questions == [
        (["ZA", "GY", "PE"], "PE"),
        (["PE", "GY", "ZA"], "GY"),
        (["ZA", "PE"], "ZA"),
        ([], "ZA"),
    ]
    assert choices == ["GY", "GY", "PE", ""]
