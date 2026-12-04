"""Shared fixtures: a fresh temporary database, an API client and a fixed today for each test."""

import shutil
from datetime import UTC, date, datetime

import pytest
from fastapi.testclient import TestClient

from backend.app import clock
from backend.app.db import create_db_engine, upgrade_database
from backend.app.main import create_app

TODAY = date(2026, 12, 3)  # a Thursday
NOW = datetime(2026, 12, 3, 15, 0, tzinfo=UTC)
# The backend answers only to local host names (test_security.py), so test clients use one.
LOCAL_URL = "http://localhost"


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch):
    """Fix today's date and the current time for every test."""
    monkeypatch.setattr(clock, "today", lambda: TODAY)
    monkeypatch.setattr(clock, "now", lambda: NOW)


def sqlite_url(path) -> str:
    return f"sqlite:///{path.as_posix()}"


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    """An empty database brought up to date once, copied for each test to save time."""
    path = tmp_path_factory.mktemp("template") / "template.db"
    eng = create_db_engine(sqlite_url(path))
    upgrade_database(eng)
    eng.dispose()
    return path


@pytest.fixture
def db_url(tmp_path, template_db) -> str:
    """A fresh, empty, up-to-date database file for this test."""
    path = tmp_path / "test.db"
    shutil.copyfile(template_db, path)
    return sqlite_url(path)


@pytest.fixture
def client(db_url):
    """An API client on an empty, up-to-date database."""
    with TestClient(create_app(db_url, load_sample_data=False), base_url=LOCAL_URL) as test_client:
        yield test_client


@pytest.fixture
def sample_client(db_url):
    """An API client on a database filled with the sample data at startup."""
    with TestClient(create_app(db_url), base_url=LOCAL_URL) as test_client:
        yield test_client


@pytest.fixture
def engine(db_url):
    """An engine on an empty, up-to-date database, for tests that work below the API."""
    eng = create_db_engine(db_url)
    upgrade_database(eng)
    yield eng
    eng.dispose()
