"""Users, and who added and last changed each row (D2, R25, R26).

Every row already in the database is credited to the "Sample data" user (decision 14), so the
author columns can be required.

Revision ID: 0002
Revises: 0001
"""

from collections.abc import Sequence
from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

import backend.app.db

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SAMPLE_DATA_USER_ID = "sample-data"
SAMPLE_DATA_USER_NAME = "Sample data"
USER_ID_LENGTH = 64

# Each table and the author columns it gets.
AUTHOR_COLUMNS = {
    "organizations": ("created_by", "updated_by"),
    "contacts": ("created_by", "updated_by"),
    "deals": ("created_by", "updated_by"),
    "activities": ("created_by", "updated_by"),
    "stage_changes": ("changed_by",),
}


def upgrade() -> None:
    users = op.create_table(
        "users",
        sa.Column("id", sa.String(length=USER_ID_LENGTH), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("created_at", backend.app.db.UTCDateTime(timezone=True), nullable=False),
        sa.Column("updated_at", backend.app.db.UTCDateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
    )
    now = datetime.now(UTC)
    op.bulk_insert(
        users,
        [
            {
                "id": SAMPLE_DATA_USER_ID,
                "name": SAMPLE_DATA_USER_NAME,
                "email": None,
                "created_at": now,
                "updated_at": now,
            }
        ],
    )
    for table_name, columns in AUTHOR_COLUMNS.items():
        _add_author_columns(table_name, columns)


def _add_author_columns(table_name: str, columns: tuple[str, ...]) -> None:
    """Add the columns as nullable, credit every row to "Sample data", then require them."""
    with op.batch_alter_table(table_name, schema=None) as batch_op:
        for column in columns:
            batch_op.add_column(sa.Column(column, sa.String(length=USER_ID_LENGTH), nullable=True))
    table = sa.table(
        table_name, *(sa.column(column, sa.String(USER_ID_LENGTH)) for column in columns)
    )
    op.execute(sa.update(table).values({column: SAMPLE_DATA_USER_ID for column in columns}))
    with op.batch_alter_table(table_name, schema=None) as batch_op:
        for column in columns:
            batch_op.alter_column(
                column, existing_type=sa.String(length=USER_ID_LENGTH), nullable=False
            )
            batch_op.create_foreign_key(
                batch_op.f(f"fk_{table_name}_{column}_users"), "users", [column], ["id"]
            )
            batch_op.create_index(batch_op.f(f"ix_{table_name}_{column}"), [column], unique=False)


def downgrade() -> None:
    for table_name, columns in reversed(AUTHOR_COLUMNS.items()):
        with op.batch_alter_table(table_name, schema=None) as batch_op:
            for column in columns:
                batch_op.drop_index(batch_op.f(f"ix_{table_name}_{column}"))
                batch_op.drop_constraint(
                    batch_op.f(f"fk_{table_name}_{column}_users"), type_="foreignkey"
                )
                batch_op.drop_column(column)
    op.drop_table("users")
