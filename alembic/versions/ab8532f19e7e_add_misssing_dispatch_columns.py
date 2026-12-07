"""add misssing dispatch columns

Revision ID: ab8532f19e7e
Revises: 1c6d849e98b9
Create Date: 2026-12-06 21:50:42.582259

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ab8532f19e7e'
down_revision: Union[str, Sequence[str], None] = '1c6d849e98b9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add columns the dispatch engine needs: site geo + readiness,
    tech location + truck link, and job part + decide flags."""

    # sites: geocode + readiness
    op.add_column("sites", sa.Column("lat", sa.Float(), nullable=True))
    op.add_column("sites", sa.Column("lon", sa.Float(), nullable=True))
    op.add_column(
        "sites",
        sa.Column("ready", sa.Boolean(), nullable=False, server_default=sa.true()),
    )

    # technicians: current location + truck link
    op.add_column("technicians", sa.Column("current_lat", sa.Float(), nullable=True))
    op.add_column("technicians", sa.Column("current_lon", sa.Float(), nullable=True))
    op.add_column(
        "technicians",
        sa.Column("truck_id", sa.UUID(), sa.ForeignKey("trucks.id"), nullable=True),
    )

    # jobs: part requirement + decide flags
    op.add_column(
        "jobs",
        sa.Column("required_part_id", sa.UUID(), sa.ForeignKey("parts.id"), nullable=True),
    )
    op.add_column(
        "jobs",
        sa.Column("is_vip", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "jobs",
        sa.Column("is_emergency", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "jobs",
        sa.Column("is_suspected_duplicate", sa.Boolean(), nullable=False, server_default=sa.false()),
    )


def downgrade() -> None:
    """Drop the dispatch columns in reverse order."""
    op.drop_column("jobs", "is_suspected_duplicate")
    op.drop_column("jobs", "is_emergency")
    op.drop_column("jobs", "is_vip")
    op.drop_column("jobs", "required_part_id")

    op.drop_column("technicians", "truck_id")
    op.drop_column("technicians", "current_lon")
    op.drop_column("technicians", "current_lat")

    op.drop_column("sites", "ready")
    op.drop_column("sites", "lon")
    op.drop_column("sites", "lat")