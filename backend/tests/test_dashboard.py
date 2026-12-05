"""Dashboard figures for a known set of data (R9, R10, R19). Today is Thursday 3 December 2026."""

from datetime import timedelta

import pytest

from backend.app import clock
from backend.tests.conftest import NOW
from backend.tests.helpers import make_activity, make_contact, make_deal

EARLIER = "2026-11-20T10:00:00Z"


@pytest.fixture
def known(client):
    """A known set of deals and follow-ups."""
    ids = {}
    ids["new"] = make_deal(client, name="Open new", stage="new", value=10_000)["id"]
    ids["qualified"] = make_deal(client, name="Open qualified", stage="qualified", value=20_000)[
        "id"
    ]
    ids["proposal"] = make_deal(client, name="Open proposal", stage="proposal", value=30_000)["id"]
    ids["negotiation"] = make_deal(
        client, name="Open negotiation", stage="negotiation", value=40_000, probability=75
    )["id"]
    ids["late"] = make_deal(
        client, name="Late proposal", stage="proposal", value=5_000, close_date="2026-12-01"
    )["id"]
    make_deal(client, name="Won December", stage="won", value=50_000, close_date="2026-12-01")
    make_deal(client, name="Won March", stage="won", value=25_000, close_date="2026-03-15")
    make_deal(client, name="Won last year", stage="won", value=10_000, close_date="2025-06-10")
    lost = make_deal(client, name="Lost May", stage="proposal", value=8_000)
    client.patch(f"/api/deals/{lost['id']}", json={"stage": "lost", "close_date": "2026-05-05"})
    make_deal(client, name="Lost last year", stage="lost", value=3_000, close_date="2025-02-01")

    contact = make_contact(client)
    ids["contact"] = contact["id"]
    for offset_day, done in [
        ("2026-11-30", False),
        ("2026-12-02", False),
        ("2026-12-03", False),
        ("2026-12-10", False),
        ("2026-12-11", False),
        ("2026-11-28", True),
    ]:
        make_activity(
            client,
            contact_id=contact["id"],
            description=f"Due {offset_day}",
            follow_up_date=offset_day,
            done=done,
            occurred_at=EARLIER,
        )
    make_activity(
        client,
        deal_id=ids["late"],
        description="Deal follow-up",
        follow_up_date="2026-11-01",
        occurred_at=EARLIER,
    )
    return ids


def test_r19_headline_figures(client, known):
    d = client.get("/api/dashboard").json()
    assert d["today"] == "2026-12-03"
    assert d["open_deal_count"] == 5
    assert d["late_deal_count"] == 1
    assert d["open_value"] == 105_000
    assert d["expected_revenue"] == 49_000  # R9: 1,000 + 4,000 + 12,000 + 30,000 + 2,000
    assert d["revenue_won"] == 75_000
    assert d["revenue_won_previous"] == 10_000
    assert d["deals_won"] == 2
    assert d["deals_won_previous"] == 1
    assert d["win_rate"] == 66.7
    assert d["win_rate_previous"] == 50.0


def test_r19_twelve_months_ending_this_month(client, known):
    months = client.get("/api/dashboard").json()["months"]
    assert len(months) == 12
    assert months[0]["month"] == "2026-01-01"
    assert months[-1]["month"] == "2026-12-01"
    by_month = {m["month"]: (m["revenue_won"], m["deals_won"]) for m in months}
    assert by_month["2026-03-01"] == (25_000, 1)
    assert by_month["2026-12-01"] == (50_000, 1)
    assert sum(v for v, _ in by_month.values()) == 75_000


def test_r19_concern3_funnel(client, known):
    funnel = client.get("/api/dashboard").json()["funnel"]
    assert [(s["stage"], s["count"], s["value"]) for s in funnel] == [
        ("new", 10, 201_000),
        ("qualified", 8, 188_000),
        ("proposal", 7, 168_000),
        ("negotiation", 4, 125_000),
        ("won", 3, 85_000),
    ]


def test_r19_pipeline_by_stage(client, known):
    pipeline = client.get("/api/dashboard").json()["pipeline"]
    assert [
        (p["stage"], p["count"], p["usual_probability"], p["value"], p["expected_revenue"])
        for p in pipeline
    ] == [
        ("new", 1, 10, 10_000, 1_000),
        ("qualified", 1, 20, 20_000, 4_000),
        ("proposal", 2, 40, 35_000, 14_000),
        ("negotiation", 1, 60, 40_000, 30_000),
    ]


def test_r10_r19_follow_up_order(client, known):
    follow_ups = client.get("/api/dashboard").json()["follow_ups"]
    assert [f["description"] for f in follow_ups["overdue"]] == [
        "Deal follow-up",
        "Due 2026-11-30",
        "Due 2026-12-02",
    ]
    assert [f["description"] for f in follow_ups["coming_up"]] == [
        "Due 2026-12-03",
        "Due 2026-12-10",
    ]
    first = follow_ups["overdue"][0]
    assert first["deal"]["name"] == "Late proposal" and first["contact"] is None
    assert follow_ups["coming_up"][0]["contact"]["name"] == "Priya Shah"


def test_r19_recent_activity_is_the_latest_6_entries(client, known):
    deal_id = known["negotiation"]
    make_activity(client, deal_id=deal_id, description="Newest", occurred_at="2026-12-03T16:00:00Z")
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 6
    assert recent[0]["description"] == "Newest"
    times = [e["at"] for e in recent]
    assert times == sorted(times, reverse=True)
    assert any(e["kind"] == "stage_change" for e in recent)


def test_r19_figures_change_after_a_deal_is_won(client, known, monkeypatch):
    before = client.get("/api/dashboard").json()
    monkeypatch.setattr(clock, "now", lambda: NOW + timedelta(hours=1))
    client.post(f"/api/deals/{known['negotiation']}/move", json={"stage": "won", "index": 0})
    after = client.get("/api/dashboard").json()
    assert after["revenue_won"] == before["revenue_won"] + 40_000
    assert after["deals_won"] == before["deals_won"] + 1
    assert after["open_value"] == before["open_value"] - 40_000
    assert after["open_deal_count"] == before["open_deal_count"] - 1
    assert after["months"][-1]["revenue_won"] == 90_000
    assert after["recent"][0]["description"] == "Moved from Negotiation to Won"


def test_r10_figures_change_after_a_follow_up_is_added_and_marked_done(client, known):
    activity = make_activity(
        client,
        contact_id=known["contact"],
        description="Send the contract",
        follow_up_date="2026-12-04",
    )
    coming_up = client.get("/api/dashboard").json()["follow_ups"]["coming_up"]
    assert "Send the contract" in [f["description"] for f in coming_up]
    client.patch(f"/api/activities/{activity['id']}", json={"done": True})
    coming_up = client.get("/api/dashboard").json()["follow_ups"]["coming_up"]
    assert "Send the contract" not in [f["description"] for f in coming_up]


def test_r19_empty_database(client):
    d = client.get("/api/dashboard").json()
    assert d["open_deal_count"] == 0 and d["win_rate"] is None
    assert d["follow_ups"] == {"overdue": [], "coming_up": []}
    assert d["recent"] == []


def test_r19_sample_data_dashboard(sample_client):
    d = sample_client.get("/api/dashboard").json()
    assert d["open_deal_count"] == 20
    assert d["late_deal_count"] == 4
    assert len(d["follow_ups"]["overdue"]) == 6
    assert len(d["follow_ups"]["coming_up"]) == 6
    assert d["deals_won"] >= 12
    assert d["revenue_won_previous"] > 0
