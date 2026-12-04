"""App settings, read from the environment."""

import os

DEFAULT_DATABASE_URL = "sqlite:///data/accountable.db"


def database_url() -> str:
    """The database URL, from ACCOUNTABLE_DATABASE_URL or the local default."""
    return os.environ.get("ACCOUNTABLE_DATABASE_URL") or DEFAULT_DATABASE_URL
