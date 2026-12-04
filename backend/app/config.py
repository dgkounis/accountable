"""App settings, read from the environment."""

import os

DEFAULT_DATABASE_URL = "sqlite:///data/accountable.db"


def database_url() -> str:
    """The database URL, from ACCOUNTABLE_DATABASE_URL or the local default."""
    return os.environ.get("ACCOUNTABLE_DATABASE_URL") or DEFAULT_DATABASE_URL


# The names the backend answers to. Checking the Host header stops a web page that uses DNS
# rebinding from reading the local data.
DEFAULT_ALLOWED_HOSTS = ("localhost", "127.0.0.1")


def allowed_hosts() -> list[str]:
    """Host names from ACCOUNTABLE_ALLOWED_HOSTS (comma-separated), or the local defaults."""
    value = os.environ.get("ACCOUNTABLE_ALLOWED_HOSTS", "")
    hosts = [h.strip() for h in value.split(",") if h.strip()]
    return hosts or list(DEFAULT_ALLOWED_HOSTS)
