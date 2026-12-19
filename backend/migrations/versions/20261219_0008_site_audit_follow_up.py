"""saved website check and follow-up date on leads

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-19
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '0008'
down_revision: Union[str, None] = '0007'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('leads', sa.Column('site_audit', sa.JSON(), nullable=True))
    op.add_column('leads', sa.Column('follow_up_on', sa.Date(), nullable=True))
    op.create_index('ix_leads_follow_up', 'leads', ['follow_up_on'])


def downgrade() -> None:
    op.drop_index('ix_leads_follow_up', table_name='leads')
    op.drop_column('leads', 'follow_up_on')
    op.drop_column('leads', 'site_audit')
