"""App settings, read from the environment."""

import os

DEFAULT_DATABASE_URL = "sqlite:///data/accountable.db"

# Supabase gives its connection string as postgres:// or postgresql://; SQLAlchemy needs the
# driver named, and psycopg 3 is the one installed.
_POSTGRES_PREFIXES = ("postgres://", "postgresql://")
_PSYCOPG_PREFIX = "postgresql+psycopg://"


def normalize_database_url(url: str) -> str:
    """Turn a Postgres URL into the psycopg form. Any other URL is left alone."""
    for prefix in _POSTGRES_PREFIXES:
        if url.startswith(prefix):
            return _PSYCOPG_PREFIX + url.removeprefix(prefix)
    return url


def database_url() -> str:
    """The database URL, from DATABASE_URL or the local SQLite default (decision 15)."""
    return normalize_database_url(os.environ.get("DATABASE_URL") or DEFAULT_DATABASE_URL)


def is_postgres(url: str) -> bool:
    return url.startswith("postgresql")


def supabase_url() -> str:
    """The Supabase project's address, without a trailing slash, or "" when it isn't set."""
    return os.environ.get("SUPABASE_URL", "").strip().rstrip("/")


# The names the backend answers to. Checking the Host header stops a web page that uses DNS
# rebinding from reading the data.
DEFAULT_ALLOWED_HOSTS = ("localhost", "127.0.0.1")


def allowed_hosts() -> list[str]:
    """Host names from ACCOUNTABLE_ALLOWED_HOSTS (comma-separated), or the defaults (R23).

    The defaults are the local names, plus the service's own address on Render, which Render
    puts in RENDER_EXTERNAL_HOSTNAME.
    """
    value = os.environ.get("ACCOUNTABLE_ALLOWED_HOSTS", "")
    hosts = [h.strip() for h in value.split(",") if h.strip()]
    if hosts:
        return hosts
    render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
    return [*DEFAULT_ALLOWED_HOSTS, *([render_host] if render_host else [])]
