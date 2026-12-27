"""add stopped_at to attempts

Revision ID: 0008
Revises: 0007
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | Sequence[str] | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "attempts", sa.Column("stopped_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.create_check_constraint(
        op.f("ck_attempts_one_end"),
        "attempts",
        "finished_at IS NULL OR stopped_at IS NULL",
    )


def downgrade() -> None:
    op.drop_constraint(op.f("ck_attempts_one_end"), "attempts", type_="check")
    op.drop_column("attempts", "stopped_at")
