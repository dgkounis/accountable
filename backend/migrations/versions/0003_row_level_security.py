"""Row-level security on every table, on Postgres (D1).

The backend owns the tables, so it isn't affected. With row-level security on and no policies,
the roles Supabase's Data API uses for the publishable key can't read or change a row, even if
they're granted access to a table later. SQLite has no row-level security, so this does nothing
there. Alembic has no table operation for it, so this is the one migration with raw SQL (D1).

Every later migration that creates a table turns it on for that table too;
test_migrations.py checks.

Revision ID: 0003
Revises: 0002
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = (
    "alembic_version",
    "organizations",
    "contacts",
    "deals",
    "activities",
    "stage_changes",
    "users",
)


def _set_row_level_security(on: bool) -> None:
    # The migration context, not a connection, so this also works when printing SQL
    dialect = op.get_context().dialect
    if dialect.name != "postgresql":
        return
    action = "ENABLE" if on else "DISABLE"
    for table in TABLES:
        name = dialect.identifier_preparer.quote(table)
        op.execute(f"ALTER TABLE {name} {action} ROW LEVEL SECURITY")


def upgrade() -> None:
    _set_row_level_security(on=True)


def downgrade() -> None:
    _set_row_level_security(on=False)
