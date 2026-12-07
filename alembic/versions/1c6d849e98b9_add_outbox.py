"""add outbox

Revision ID: 1c6d849e98b9
Revises: d7538c93482a
Create Date: 2026-11-29 21:28:14.508533

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "1c6d849e98b9"
down_revision: Union[str, Sequence[str], None] = "d7538c93482a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None
def upgrade() -> None:
    """Job events, written in the same transaction as the job change."""
    op.create_table(
        "outbox",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("tenant_id", sa.UUID(), nullable=False),
        sa.Column("aggregate_id", sa.UUID(), nullable=False),
        sa.Column("event_type", sa.Text(), nullable=False),
        sa.Column("payload", sa.dialects.postgresql.JSONB(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "event_type IN ('created','scored','auto_assigned','exception_opened',"
            "'assigned','started','completed','sla_breached','replanned')",
            name="outbox_event_type_allowed",
        ),
    )
    op.create_index(
        "outbox_unpublished",
        "outbox",
        ["occurred_at"],# index on the occurred_at column to speed up queries 
        postgresql_where=sa.text("published_at IS NULL"),# only include rows where published_at is NULL as they are not yet published
    )
    op.execute("ALTER TABLE outbox ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE outbox FORCE ROW LEVEL SECURITY")
    op.execute(
        """
        CREATE POLICY outbox_tenant_isolation ON outbox
        USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
        WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid)
        """
    )
    op.execute("GRANT SELECT, INSERT ON outbox TO app_user")


def downgrade() -> None:
    """Remove the outbox."""
    op.execute("DROP POLICY IF EXISTS outbox_tenant_isolation ON outbox")
    op.drop_index("outbox_unpublished", table_name="outbox")
    op.drop_table("outbox")