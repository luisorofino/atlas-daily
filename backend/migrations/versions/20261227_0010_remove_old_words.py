"""save old daily sets as codes, and remove the words that are now in place_names

Revision ID: 0010
Revises: 0009
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0010"
down_revision: str | Sequence[str] | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TEXTS = postgresql.ARRAY(sa.Text())

# The code of the place whose name, or first capital, is this word. A code stays as it
# is. Two places can share a capital's name, so the one in the question goes first, and
# then the countries.
CODE_OF = """
CREATE FUNCTION pg_temp.code_of(word text, question_kind text, asked integer)
RETURNS text LANGUAGE sql AS $$
    SELECT coalesce((
        SELECT places.code
        FROM places LEFT JOIN capitals
            ON capitals.place_id = places.id AND capitals.position = 1
        WHERE word = CASE question_kind
            WHEN 'capital' THEN capitals.name
            WHEN 'flag' THEN places.name
        END
        ORDER BY places.id = asked DESC, places.category = 'sovereign' DESC
        LIMIT 1
    ), word)
$$
"""


def upgrade() -> None:
    op.execute(CODE_OF)
    op.execute("""
        UPDATE answers SET choice = pg_temp.code_of(answers.choice, q.kind, q.place_id)
        FROM daily_questions AS q WHERE q.id = answers.question_id
    """)
    op.execute("""
        UPDATE daily_questions SET
            answer = pg_temp.code_of(answer, kind, place_id),
            options = ARRAY(
                SELECT pg_temp.code_of(word, kind, place_id)
                FROM unnest(options) WITH ORDINALITY AS option (word, position)
                ORDER BY position
            )
    """)
    op.execute("DROP FUNCTION pg_temp.code_of")

    op.drop_table("capitals")
    for column in ["name", "ask_capital", "name_shortcuts", "capital_shortcuts"]:
        op.drop_column("places", column)


def downgrade() -> None:
    # The sets stay as codes, which version 0009 can read.
    op.add_column("places", sa.Column("name", sa.Text()))
    op.add_column("places", sa.Column("ask_capital", sa.Boolean()))
    op.add_column("places", sa.Column("name_shortcuts", TEXTS))
    op.add_column("places", sa.Column("capital_shortcuts", TEXTS))
    op.create_table(
        "capitals",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("place_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(
            ["place_id"],
            ["places.id"],
            name=op.f("fk_capitals_place_id_places"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_capitals")),
        sa.UniqueConstraint(
            "place_id", "position", name=op.f("uq_capitals_place_id_position")
        ),
    )
    op.execute("""
        UPDATE places SET
            name = words.name,
            ask_capital = words.ask_capital,
            name_shortcuts = words.name_shortcuts,
            capital_shortcuts = words.capital_shortcuts
        FROM place_names AS words
        WHERE words.place_id = places.id AND words.language = 'en'
    """)
    op.execute("""
        INSERT INTO capitals (place_id, name, position)
        SELECT place_id, capital.name, capital.position
        FROM place_names, unnest(capitals) WITH ORDINALITY AS capital (name, position)
        WHERE language = 'en'
    """)
