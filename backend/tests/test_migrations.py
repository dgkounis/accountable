"""Migrations build exactly the tables in db.py (R20, D1)."""

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import inspect

from backend.app.db import create_db_engine, metadata, upgrade_database
from backend.tests.conftest import sqlite_url


@pytest.fixture
def engine(tmp_path):
    """Run every migration on a brand-new, empty SQLite database."""
    eng = create_db_engine(sqlite_url(tmp_path / "empty.db"))
    upgrade_database(eng)
    yield eng
    eng.dispose()


def test_r20_migrations_build_the_tables_in_db_py(engine):
    with engine.connect() as conn:
        context = MigrationContext.configure(conn, opts={"compare_type": True})
        diff = compare_metadata(context, metadata)
    assert diff == [], f"Migrations and db.py differ: {diff}"


def test_r20_constraints_and_indexes_exist(engine):
    inspector = inspect(engine)
    assert set(inspector.get_table_names()) == {
        "alembic_version",
        "organizations",
        "contacts",
        "deals",
        "activities",
        "stage_changes",
    }
    for table in metadata.sorted_tables:
        expected_checks = {
            c.name for c in table.constraints if c.__class__.__name__ == "CheckConstraint"
        }
        actual_checks = {c["name"] for c in inspector.get_check_constraints(table.name)}
        assert expected_checks == actual_checks, table.name

        expected_fks = {
            (fk.parent.name, fk.column.table.name, fk.ondelete) for fk in table.foreign_keys
        }
        actual_fks = {
            (fk["constrained_columns"][0], fk["referred_table"], fk["options"].get("ondelete"))
            for fk in inspector.get_foreign_keys(table.name)
        }
        assert expected_fks == actual_fks, table.name

        expected_indexes = {i.name for i in table.indexes}
        actual_indexes = {i["name"] for i in inspector.get_indexes(table.name)}
        assert expected_indexes == actual_indexes, table.name

        expected_columns = {c.name: c.nullable for c in table.columns}
        actual_columns = {c["name"]: c["nullable"] for c in inspector.get_columns(table.name)}
        assert expected_columns == actual_columns, table.name
