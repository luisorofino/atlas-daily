"""add capitals

Revision ID: 0002
Revises: 0001
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | Sequence[str] | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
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
    # The table already has rows, and a required column can't be empty in them. So
    # they get "false" first, and the loader sets the real value right after.
    for name in ("ask_capital", "ask_capital_daily"):
        op.add_column(
            "places",
            sa.Column(name, sa.Boolean(), nullable=False, server_default=sa.false()),
        )
        op.alter_column("places", name, server_default=None)


def downgrade() -> None:
    op.drop_column("places", "ask_capital_daily")
    op.drop_column("places", "ask_capital")
    op.drop_table("capitals")
