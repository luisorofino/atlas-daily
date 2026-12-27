"""add the population and size of each place

Revision ID: 0011
Revises: 0010
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0011"
down_revision: str | Sequence[str] | None = "0010"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Empty until the loader fills them in, right after this.
    op.add_column("places", sa.Column("population", sa.BigInteger(), nullable=True))
    op.add_column("places", sa.Column("population_year", sa.Integer(), nullable=True))
    op.add_column("places", sa.Column("area", sa.Float(), nullable=True))


def downgrade() -> None:
    op.drop_column("places", "area")
    op.drop_column("places", "population_year")
    op.drop_column("places", "population")
