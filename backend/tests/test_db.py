"""The SQLite connection settings (D1)."""

from sqlalchemy import func, select, text


def test_d1_sqlite_enforces_foreign_keys(engine):
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar_one() == 1


def test_d15_lower_on_sqlite_changes_letters_with_accents_and_passes_null_through(engine):
    with engine.connect() as conn:
        assert conn.execute(select(func.lower("ZOË ÅSA Ünal"))).scalar_one() == "zoë åsa ünal"
        assert conn.execute(select(func.lower(None))).scalar_one() is None
