"""The sample data (D10, R22)."""

from collections import Counter
from datetime import timedelta

import pytest
from sqlalchemy import delete, select

from backend.app import rules, seed
from backend.app.db import (
    SAMPLE_DATA_USER_ID,
    activities,
    contacts,
    deals,
    insert_row,
    organizations,
    stage_changes,
    users,
)
from backend.tests.conftest import NOW, TODAY


def load(engine):
    with engine.begin() as conn:
        seed.reset(conn)
    with engine.connect() as conn:
        return {
            "organizations": [r._asdict() for r in conn.execute(select(organizations))],
            "contacts": [r._asdict() for r in conn.execute(select(contacts))],
            "deals": [r._asdict() for r in conn.execute(select(deals))],
            "activities": [r._asdict() for r in conn.execute(select(activities))],
            "stage_changes": [
                r._asdict()
                for r in conn.execute(
                    select(stage_changes).order_by(stage_changes.c.changed_at, stage_changes.c.id)
                )
            ],
        }


def test_r22_sizes(engine):
    data = load(engine)
    assert 13 <= len(data["organizations"]) <= 17
    assert 45 <= len(data["contacts"]) <= 55
    assert 38 <= len(data["deals"]) <= 45
    assert 110 <= len(data["activities"]) <= 130


def test_r22_every_stage_and_status_present(engine):
    data = load(engine)
    stages = Counter(d["stage"] for d in data["deals"])
    assert set(stages) == set(rules.STAGES)
    assert sum(stages[s] for s in rules.OPEN_STAGES) == 20
    statuses = Counter(c["status"] for c in data["contacts"])
    assert statuses == {"lead": 18, "qualified": 14, "customer": 18}
    assert sum(1 for c in data["contacts"] if c["organization_id"] is None) == 2
    assert len({o["industry"] for o in data["organizations"]}) >= 7


def test_r22_won_and_lost_spread_over_the_past_12_months(engine):
    data = load(engine)
    year_ago = TODAY - timedelta(days=365)
    won = [d for d in data["deals"] if d["stage"] == "won" and d["close_date"] >= year_ago]
    lost = [d for d in data["deals"] if d["stage"] == "lost" and d["close_date"] >= year_ago]
    assert 12 <= len(won) <= 16
    assert 4 <= len(lost) <= 7
    assert len({(d["close_date"].year, d["close_date"].month) for d in won}) >= 8


def test_r22_four_late_deals(engine):
    data = load(engine)
    late = [d for d in data["deals"] if rules.is_late(d["stage"], d["close_date"], TODAY)]
    assert len(late) == 4


def test_r22_open_close_dates_mostly_in_the_next_4_months(engine):
    data = load(engine)
    open_deals = [d for d in data["deals"] if rules.is_open(d["stage"])]
    upcoming = [d for d in open_deals if TODAY <= d["close_date"] <= TODAY + timedelta(days=122)]
    assert len(upcoming) >= len(open_deals) - 4


def test_r22_follow_ups_overdue_and_coming_up(engine):
    data = load(engine)
    groups = Counter(
        rules.follow_up_group(a["follow_up_date"], a["done"], TODAY) for a in data["activities"]
    )
    assert groups["overdue"] == 6
    assert groups["coming_up"] == 6
    further = [
        a
        for a in data["activities"]
        if a["follow_up_date"] and a["follow_up_date"] > TODAY + timedelta(days=7)
    ]
    assert len(further) >= 2
    assert sum(1 for a in data["activities"] if a["follow_up_date"] and a["done"]) >= 5


def test_r22_activities_mostly_in_the_past_6_months_and_none_in_the_future(engine):
    data = load(engine)
    from backend.tests.conftest import NOW

    times = [a["occurred_at"] for a in data["activities"]]
    assert max(times) <= NOW
    recent = [t for t in times if t >= NOW - timedelta(days=184)]
    assert len(recent) >= 0.9 * len(times)
    assert {a["type"] for a in data["activities"]} == set(rules.ACTIVITY_TYPES)
    assert sum(1 for a in data["activities"] if a["contact_id"]) >= 20
    assert sum(1 for a in data["activities"] if a["deal_id"]) >= 20


def test_r5a_furthest_stage_matches_history(engine):
    data = load(engine)
    history: dict[int, list] = {}
    for change in data["stage_changes"]:
        history.setdefault(change["deal_id"], []).append(change)
    for deal in data["deals"]:
        changes = history[deal["id"]]
        assert changes[0]["from_stage"] is None
        assert changes[0]["description"] == rules.stage_change_description(
            None, changes[0]["to_stage"]
        )
        assert changes[-1]["to_stage"] == deal["stage"]
        furthest = None
        for change in changes:
            furthest = rules.advance_furthest_stage(furthest, change["to_stage"])
        assert deal["furthest_stage"] == furthest, deal["name"]
        assert deal["probability"] == rules.USUAL_PROBABILITY[deal["stage"]]


def test_r22_values_and_websites(engine):
    data = load(engine)
    assert all(500_000 <= d["value_cents"] <= 15_000_000 for d in data["deals"])
    assert all(o["website"].endswith(".example") for o in data["organizations"] if o["website"])
    assert all(c["email"].endswith(".example") for c in data["contacts"] if c["email"])


def test_r22_positions_are_contiguous_in_each_column(engine):
    data = load(engine)
    by_stage: dict[str, list[int]] = {}
    for d in data["deals"]:
        by_stage.setdefault(d["stage"], []).append(d["position"])
    for positions in by_stage.values():
        assert sorted(positions) == list(range(len(positions)))


def test_r22_same_output_twice(engine):
    def strip(data):
        return {
            table: [{k: v for k, v in row.items() if k != "id"} for row in rows]
            for table, rows in data.items()
        }

    first = strip(load(engine))
    second = strip(load(engine))
    assert first == second


def test_decision_14_every_sample_row_is_by_sample_data(engine):
    data = load(engine)
    for table in ("organizations", "contacts", "deals", "activities"):
        authors = {(row["created_by"], row["updated_by"]) for row in data[table]}
        assert authors == {(SAMPLE_DATA_USER_ID, SAMPLE_DATA_USER_ID)}, table
    assert {row["changed_by"] for row in data["stage_changes"]} == {SAMPLE_DATA_USER_ID}


def test_r21_reset_keeps_the_users_and_brings_back_sample_data(engine):
    with engine.begin() as conn:
        insert_row(conn, users, id="user-1", name="Priya Shah", created_at=NOW, updated_at=NOW)
        conn.execute(delete(users).where(users.c.id == SAMPLE_DATA_USER_ID))
        seed.reset(conn)
    with engine.connect() as conn:
        names = dict(conn.execute(select(users.c.id, users.c.name)).all())
    assert names == {"user-1": "Priya Shah", SAMPLE_DATA_USER_ID: "Sample data"}


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_decision_15_seed_refuses_postgres_without_the_flag_and_never_connects(
    monkeypatch, capsys, scheme
):
    monkeypatch.setenv("DATABASE_URL", f"{scheme}://user:pw@db.team.example:5432/postgres")

    def no_engine(_url):
        raise AssertionError("seed connected to Postgres")

    monkeypatch.setattr(seed, "create_db_engine", no_engine)
    with pytest.raises(SystemExit) as stopped:
        seed.main([])
    assert stopped.value.code == 1
    message = capsys.readouterr().err
    assert "db.team.example" in message
    assert "--confirm-postgres" in message


def test_decision_15_seed_goes_ahead_on_postgres_with_the_flag():
    url = "postgresql+psycopg://user:pw@db.team.example/postgres"
    assert seed.refusal(url, confirmed=True) is None
    assert seed.refusal("sqlite:///data/accountable.db", confirmed=False) is None
