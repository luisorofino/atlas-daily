"""say how difficult each quiz is

Revision ID: 0015
Revises: 0014
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0015"
down_revision: str | Sequence[str] | None = "0014"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # The quizzes that players made before this are "medium" until they change it.
    op.add_column(
        "quizzes",
        sa.Column("difficulty", sa.Text(), server_default="medium", nullable=False),
    )


def downgrade() -> None:
    op.drop_column("quizzes", "difficulty")
