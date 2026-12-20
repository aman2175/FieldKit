"""add lifecycle timestamps to jobs

Revision ID: 91ded3395670
Revises: a1863aeac2a1
Create Date: 2026-12-19 19:11:06.008016

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '91ded3395670'
down_revision: Union[str, Sequence[str], None] = 'a1863aeac2a1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('jobs',
    sa.Column('started_At', sa.DateTime(timezone=True), nullable=True))
    op.add_column('jobs', sa.Column('completed_At', sa.DateTime(timezone=True), nullable=True)
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_Column('jobs', 'started_At')
    op.drop_Column('jobs', 'completed_At')
    pass
