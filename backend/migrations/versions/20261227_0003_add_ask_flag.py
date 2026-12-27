"""add ask_flag

Revision ID: 0003
Revises: 0002
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | Sequence[str] | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # A temporary "false" for the rows already there, as in 0002.
    op.add_column(
        "places",
        sa.Column("ask_flag", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.alter_column("places", "ask_flag", server_default=None)


def downgrade() -> None:
    op.drop_column("places", "ask_flag")
