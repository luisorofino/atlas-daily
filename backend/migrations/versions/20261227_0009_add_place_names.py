"""add place_names, with the words about each place in every language

Revision ID: 0009
Revises: 0008
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0009"
down_revision: str | Sequence[str] | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Still there for a server of the version before, but no longer filled in.
OLD_COLUMNS = ["name", "ask_capital", "name_shortcuts", "capital_shortcuts"]


def upgrade() -> None:
    texts = postgresql.ARRAY(sa.Text())
    op.create_table(
        "place_names",
        sa.Column("place_id", sa.Integer(), nullable=False),
        sa.Column("language", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("capitals", texts, nullable=False),
        sa.Column("name_shortcuts", texts, nullable=False),
        sa.Column("capital_shortcuts", texts, nullable=False),
        sa.Column("ask_capital", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(
            ["place_id"],
            ["places.id"],
            name=op.f("fk_place_names_place_id_places"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("place_id", "language", name=op.f("pk_place_names")),
    )
    for column in OLD_COLUMNS:
        op.alter_column("places", column, nullable=True)


def downgrade() -> None:
    # A place added since then has no English name in the old column. Run the loader of
    # the old version afterwards: it fills in everything again.
    op.execute("DELETE FROM places WHERE name IS NULL")
    for column in OLD_COLUMNS:
        op.alter_column("places", column, nullable=False)
    op.drop_table("place_names")
