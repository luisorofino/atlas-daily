"""count the games of each quiz, and remember the language of each account

Revision ID: 0014
Revises: 0013
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0014"
down_revision: str | Sequence[str] | None = "0013"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("language", sa.Text(), nullable=True))
    op.add_column(
        "quizzes",
        sa.Column("plays", sa.Integer(), server_default="0", nullable=False),
    )
    op.add_column(
        "quiz_scores",
        sa.Column("played_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("quiz_scores", "played_at")
    op.drop_column("quizzes", "plays")
    op.drop_column("users", "language")
