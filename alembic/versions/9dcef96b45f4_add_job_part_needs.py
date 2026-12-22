"""add job part needs

Revision ID: 9dcef96b45f4
Revises: 983ecb411fc0
Create Date: 2026-12-21 20:17:57.300494

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "9dcef96b45f4"
down_revision: Union[str, Sequence[str], None] = "983ecb411fc0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Parts a job still needs. Many per job."""
    op.create_table(
        "job_part_needs",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("tenant_id", sa.UUID(), nullable=False),
        sa.Column("job_id", sa.UUID(), sa.ForeignKey("jobs.id"), nullable=False),
        sa.Column("part_id", sa.UUID(), sa.ForeignKey("parts.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.execute("ALTER TABLE job_part_needs ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE job_part_needs FORCE ROW LEVEL SECURITY")
    op.execute(
        """
        CREATE POLICY job_part_needs_tenant_isolation ON job_part_needs
        USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
        WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid)
        """
    )
    op.execute("GRANT SELECT, INSERT ON job_part_needs TO app_user")


def downgrade() -> None:
    """Remove job part needs."""
    op.execute("DROP POLICY IF EXISTS job_part_needs_tenant_isolation ON job_part_needs")
    op.drop_table("job_part_needs")