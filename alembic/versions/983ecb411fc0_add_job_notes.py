"""add job notes

Revision ID: 983ecb411fc0
Revises: 91ded3395670
Create Date: 2026-12-21 20:01:50.657171

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '983ecb411fc0'
down_revision: Union[str, Sequence[str], None] = '91ded3395670'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Free-text notes on a job. Many per job."""
    op.create_table(
        "job_notes",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("tenant_id", sa.UUID(), nullable=False),
        sa.Column("job_id", sa.UUID(), sa.ForeignKey("jobs.id"), nullable=False),
        sa.Column("actor", sa.Text(), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.execute("ALTER TABLE job_notes ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE job_notes FORCE ROW LEVEL SECURITY")
    op.execute(
        """
        CREATE POLICY job_notes_tenant_isolation ON job_notes
        USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
        WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid)
        """
    )
    op.execute("GRANT SELECT, INSERT ON job_notes TO app_user")
def downgrade() -> None:
    """Remove job notes."""
    op.execute("DROP POLICY IF EXISTS job_notes_tenant_isolation ON job_notes")
    op.drop_table("job_notes")