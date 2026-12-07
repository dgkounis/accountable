"""Settings: the database URL (decision 15, D1) and the allowed host names (R23)."""

import pytest

from backend.app import config


@pytest.fixture(autouse=True)
def no_settings(monkeypatch):
    for name in ("DATABASE_URL", "ACCOUNTABLE_ALLOWED_HOSTS", "RENDER_EXTERNAL_HOSTNAME"):
        monkeypatch.delenv(name, raising=False)


def test_decision_15_no_database_url_means_the_local_sqlite_file():
    assert config.database_url() == "sqlite:///data/accountable.db"


@pytest.mark.parametrize("scheme", ["postgres", "postgresql"])
def test_d1_a_supabase_url_is_turned_into_the_psycopg_form(monkeypatch, scheme):
    monkeypatch.setenv("DATABASE_URL", f"{scheme}://user:pw@db.example.com:5432/postgres")
    assert config.database_url() == "postgresql+psycopg://user:pw@db.example.com:5432/postgres"


def test_d1_a_url_already_in_the_psycopg_form_or_for_sqlite_is_left_alone(monkeypatch):
    url = "postgresql+psycopg://user:pw@db.example.com/postgres"
    monkeypatch.setenv("DATABASE_URL", url)
    assert config.database_url() == url
    monkeypatch.setenv("DATABASE_URL", "sqlite:///other.db")
    assert config.database_url() == "sqlite:///other.db"


def test_r23_render_s_host_name_is_allowed_when_render_sets_it(monkeypatch):
    assert config.allowed_hosts() == ["localhost", "127.0.0.1"]
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    assert config.allowed_hosts() == ["localhost", "127.0.0.1", "accountable.onrender.com"]


def test_r23_accountable_allowed_hosts_replaces_the_list(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    monkeypatch.setenv("ACCOUNTABLE_ALLOWED_HOSTS", "crm.example.com, localhost")
    assert config.allowed_hosts() == ["crm.example.com", "localhost"]


def test_d14_supabase_url_loses_its_trailing_slash(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co/")
    assert config.supabase_url() == "https://abc.supabase.co"
    monkeypatch.delenv("SUPABASE_URL")
    assert config.supabase_url() == ""
