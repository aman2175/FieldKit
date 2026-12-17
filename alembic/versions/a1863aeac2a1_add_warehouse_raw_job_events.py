"""add warehouse.raw_job_events

Revision ID: a1863aeac2a1
Revises: ab8532f19e7e
Create Date: 2026-12-16 21:31:51.411268

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1863aeac2a1'
down_revision: Union[str, Sequence[str], None] = 'ab8532f19e7e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS warehouse")
    op.create_table(
        "raw_job_events",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("tenant_id", sa.UUID(), nullable=False),
        sa.Column("aggregate_id", sa.UUID(), nullable=False),
        sa.Column("event_type", sa.Text(), nullable=False),
        sa.Column("payload", sa.dialects.postgresql.JSONB(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        schema="warehouse",
    )
    op.execute("GRANT USAGE ON SCHEMA warehouse TO app_user")
    op.execute("GRANT SELECT ON warehouse.raw_job_events TO app_user")
def downgrade() -> None:
    op.drop_table("raw_job_events", schema="warehouse")