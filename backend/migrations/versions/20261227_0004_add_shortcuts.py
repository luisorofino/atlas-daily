"""add shortcuts

Revision ID: 0004
Revises: 0003
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0004"
down_revision: str | Sequence[str] | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

COLUMNS = ["name_shortcuts", "capital_shortcuts"]


def upgrade() -> None:
    # A temporary empty list for the rows already there, as in 0002.
    for name in COLUMNS:
        kind = postgresql.ARRAY(sa.Text())
        op.add_column(
            "places", sa.Column(name, kind, nullable=False, server_default="{}")
        )
        op.alter_column("places", name, server_default=None)


def downgrade() -> None:
    for name in reversed(COLUMNS):
        op.drop_column("places", name)
