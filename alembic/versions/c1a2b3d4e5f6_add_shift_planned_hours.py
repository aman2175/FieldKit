"""add shift planned hours

Revision ID: c1a2b3d4e5f6
Revises: 9dcef96b45f4
Create Date: 2026-12-29 18:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c1a2b3d4e5f6"
down_revision: Union[str, Sequence[str], None] = "9dcef96b45f4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Keep the 4/8/12 hour choice after a technician clocks out."""
    op.add_column("shifts", sa.Column("planned_hours", sa.Numeric(6, 2), nullable=True))
    op.execute(
        """
        UPDATE shifts
        SET planned_hours = ROUND(
            EXTRACT(EPOCH FROM (ends_at - starts_at)) / 3600.0,
            2
        )
        """
    )


def downgrade() -> None:
    op.drop_column("shifts", "planned_hours")
