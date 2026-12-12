"""add booking metadata

Revision ID: 0002_booking_metadata
Revises: 0001_initial
Create Date: 2026-12-12

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_booking_metadata"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("bookings", sa.Column("booking_metadata", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("bookings", "booking_metadata")
