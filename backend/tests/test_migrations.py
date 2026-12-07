"""Migrations build exactly the tables in db.py, and keep the data already there (R20, D1)."""

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import func, inspect, select

from backend.app.db import (
    MIGRATIONS_DIR,
    SAMPLE_DATA_USER_ID,
    activities,
    contacts,
    create_db_engine,
    deals,
    metadata,
    organizations,
    stage_changes,
    upgrade_database,
    users,
)
from backend.tests.conftest import NOW, sqlite_url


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
        "users",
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


def _upgrade_to(engine, revision: str) -> None:
    cfg = Config()
    cfg.set_main_option("script_location", str(MIGRATIONS_DIR))
    with engine.begin() as conn:
        cfg.attributes["connection"] = conn
        command.upgrade(cfg, revision)


def _plain_insert(table_name: str, values: dict):
    """An insert that doesn't use db.py's tables, which have the columns added later."""
    return sa.table(table_name, *(sa.column(name) for name in values)).insert().values(**values)


def _fill_at_0001(engine) -> None:
    at = NOW.strftime("%Y-%m-%d %H:%M:%S.%f")  # as SQLite stores a UTC date-time
    stamps = {"created_at": at, "updated_at": at}
    rows = [
        ("organizations", {"id": 1, "name": "Acme", **stamps}),
        ("contacts", {"id": 1, "name": "Priya", "status": "lead", "organization_id": 1, **stamps}),
        (
            "deals",
            {
                "id": 1,
                "name": "Fleet",
                "stage": "proposal",
                "furthest_stage": "proposal",
                "value_cents": 100,
                "probability": 40,
                "position": 0,
                "organization_id": 1,
                "contact_id": 1,
                **stamps,
            },
        ),
        (
            "activities",
            {
                "id": 1,
                "type": "note",
                "description": "On the deal",
                "occurred_at": at,
                "done": False,
                "deal_id": 1,
                **stamps,
            },
        ),
        (
            "activities",
            {
                "id": 2,
                "type": "call",
                "description": "On the contact",
                "occurred_at": at,
                "done": False,
                "contact_id": 1,
                **stamps,
            },
        ),
        (
            "stage_changes",
            {
                "id": 1,
                "to_stage": "new",
                "description": "Created at New",
                "changed_at": at,
                "deal_id": 1,
            },
        ),
    ]
    with engine.begin() as conn:
        for table_name, values in rows:
            conn.execute(_plain_insert(table_name, values))


def test_d2_upgrading_a_database_with_data_credits_every_row_to_sample_data(tmp_path):
    eng = create_db_engine(sqlite_url(tmp_path / "old.db"))
    try:
        _upgrade_to(eng, "0001")
        _fill_at_0001(eng)
        upgrade_database(eng)
        with eng.connect() as conn:
            assert conn.execute(select(users.c.id, users.c.name)).all() == [
                (SAMPLE_DATA_USER_ID, "Sample data")
            ]
            counts = {
                t.name: conn.execute(select(func.count()).select_from(t)).scalar_one()
                for t in (organizations, contacts, deals, activities, stage_changes)
            }
            assert counts == {
                "organizations": 1,
                "contacts": 1,
                "deals": 1,
                "activities": 2,
                "stage_changes": 1,
            }
            assert conn.execute(select(contacts.c.organization_id)).scalar_one() == 1
            deal = conn.execute(select(deals.c.organization_id, deals.c.contact_id)).one()
            assert tuple(deal) == (1, 1)
            links = conn.execute(
                select(activities.c.deal_id, activities.c.contact_id).order_by(activities.c.id)
            ).all()
            assert [tuple(r) for r in links] == [(1, None), (None, 1)]
            assert conn.execute(select(stage_changes.c.deal_id)).scalar_one() == 1
            for t in (organizations, contacts, deals, activities):
                authors = set(conn.execute(select(t.c.created_by, t.c.updated_by)).all())
                assert authors == {(SAMPLE_DATA_USER_ID, SAMPLE_DATA_USER_ID)}, t.name
            assert set(conn.execute(select(stage_changes.c.changed_by)).scalars()) == {
                SAMPLE_DATA_USER_ID
            }
            assert conn.exec_driver_sql("PRAGMA foreign_key_check").all() == []
            assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1
    finally:
        eng.dispose()
