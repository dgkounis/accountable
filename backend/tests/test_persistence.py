"""Keeping data (R20, R21): what one app writes, a new app reads back."""

import os
import subprocess
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import func, insert, select

from backend.app import seed
from backend.app.db import create_db_engine, deals, insert_row, organizations
from backend.app.main import create_app
from backend.tests.conftest import LOCAL_URL, NOW

REPO_ROOT = Path(__file__).resolve().parents[2]


def count(db_url, table):
    eng = create_db_engine(db_url)
    try:
        with eng.connect() as conn:
            return conn.execute(select(func.count()).select_from(table)).scalar_one()
    finally:
        eng.dispose()


def test_r22_startup_loads_sample_data_into_an_empty_database(db_url):
    with TestClient(create_app(db_url), base_url=LOCAL_URL):
        pass
    assert count(db_url, organizations) == len(seed.ORGANIZATIONS)


def test_r22_startup_leaves_a_database_with_data_alone(db_url):
    eng = create_db_engine(db_url)
    with eng.begin() as conn:
        conn.execute(insert(organizations).values(name="Only one", created_at=NOW, updated_at=NOW))
    eng.dispose()
    with TestClient(create_app(db_url), base_url=LOCAL_URL):
        pass
    assert count(db_url, organizations) == 1
    assert count(db_url, deals) == 0


def test_r21_seed_command_empties_and_refills_a_database_with_data(db_url):
    eng = create_db_engine(db_url)
    with eng.begin() as conn:
        conn.execute(
            insert(organizations).values(name="Not sample data", created_at=NOW, updated_at=NOW)
        )
    eng.dispose()
    env = {**os.environ, "ACCOUNTABLE_DATABASE_URL": db_url}
    result = subprocess.run(
        [sys.executable, "-m", "backend.app.seed"],
        cwd=REPO_ROOT,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert count(db_url, organizations) == len(seed.ORGANIZATIONS)
    eng = create_db_engine(db_url)
    with eng.connect() as conn:
        names = set(conn.execute(select(organizations.c.name)).scalars())
    eng.dispose()
    assert "Not sample data" not in names


def test_r21_seed_command_works_on_a_new_database(tmp_path):
    db_url = f"sqlite:///{(tmp_path / 'new' / 'fresh.db').as_posix()}"
    env = {**os.environ, "ACCOUNTABLE_DATABASE_URL": db_url}
    result = subprocess.run(
        [sys.executable, "-m", "backend.app.seed"],
        cwd=REPO_ROOT,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert count(db_url, organizations) == len(seed.ORGANIZATIONS)


def test_r20_data_written_by_one_app_is_read_back_by_a_new_app(db_url):
    with TestClient(create_app(db_url, load_sample_data=False), base_url=LOCAL_URL) as first:
        org = first.post("/api/organizations", json={"name": "Acme Logistics"}).json()
        deal = first.post(
            "/api/deals",
            json={
                "name": "Big one",
                "stage": "proposal",
                "value": 123_456,
                "organization_id": org["id"],
            },
        ).json()
        activity = first.post(
            "/api/activities",
            json={
                "type": "call",
                "description": "Call",
                "deal_id": deal["id"],
                "occurred_at": "2026-12-01T09:30:00-08:00",
            },
        ).json()
    with TestClient(create_app(db_url, load_sample_data=False), base_url=LOCAL_URL) as second:
        read_deal = second.get(f"/api/deals/{deal['id']}").json()
        assert read_deal["value"] == 123_456
        assert read_deal["organization_name"] == "Acme Logistics"
        timeline = second.get(f"/api/deals/{deal['id']}/timeline").json()
        read_activity = next(e for e in timeline if e["kind"] == "activity")
        assert read_activity["id"] == activity["id"]
        assert read_activity["at"] == "2026-12-01T17:30:00Z"


def test_d2_money_stored_as_cents(db_url):
    with TestClient(create_app(db_url, load_sample_data=False), base_url=LOCAL_URL) as client:
        client.post("/api/deals", json={"name": "Cents", "stage": "new", "value": 48_000})
    eng = create_db_engine(db_url)
    with eng.connect() as conn:
        assert conn.execute(select(deals.c.value_cents)).scalar_one() == 4_800_000
    eng.dispose()


def test_r14_listing_1000_deals_stays_quick(db_url):
    import time

    eng = create_db_engine(db_url)
    with eng.begin() as conn:
        org_id = insert_row(conn, organizations, name="Big Co", created_at=NOW, updated_at=NOW)
        conn.execute(
            insert(deals),
            [
                {
                    "name": f"Deal {i}",
                    "stage": "new",
                    "furthest_stage": "new",
                    "value_cents": 1_000_000 + i,
                    "probability": 10,
                    "position": i,
                    "organization_id": org_id,
                    "created_at": NOW,
                    "updated_at": NOW,
                }
                for i in range(1000)
            ],
        )
    eng.dispose()
    with TestClient(create_app(db_url, load_sample_data=False), base_url=LOCAL_URL) as client:
        client.get("/api/deals")  # warm up
        start = time.perf_counter()
        response = client.get("/api/deals")
        elapsed = time.perf_counter() - start
    assert len(response.json()) == 1000
    assert elapsed < 1.0, f"Listing 1,000 deals took {elapsed:.2f}s"
