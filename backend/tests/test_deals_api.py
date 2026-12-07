"""Deal endpoints (R3, R5, R7, R11, R18, concern 5, D3)."""

import pytest

from backend.tests.conftest import TODAY
from backend.tests.helpers import errors_by_field, make_activity, make_contact, make_deal, make_org


def column(client, stage):
    deals = [d for d in client.get("/api/deals").json() if d["stage"] == stage]
    return [d["name"] for d in sorted(deals, key=lambda d: d["position"])]


def stage_changes(client, deal_id):
    return [
        e
        for e in client.get(f"/api/deals/{deal_id}/timeline").json()
        if e["kind"] == "stage_change"
    ]


def test_r3_create_and_read(client):
    org = make_org(client)
    contact = make_contact(client, organization_id=org["id"])
    deal = make_deal(
        client,
        organization_id=org["id"],
        contact_id=contact["id"],
        stage="proposal",
        value=74_000,
        close_date="2026-12-22",
    )
    assert deal["value"] == 74_000
    assert deal["probability"] == 40
    assert deal["expected_revenue"] == 29_600
    assert deal["organization_name"] == "Acme Logistics"
    assert deal["contact_name"] == "Priya Shah"
    assert deal["close_date"] == "2026-12-22"
    assert deal["is_late"] is False
    assert deal["furthest_stage"] == "proposal"
    read = client.get(f"/api/deals/{deal['id']}").json()
    assert {k: v for k, v in read.items() if k not in ("created_by", "updated_by")} == deal


def test_r3_probability_defaults_to_stage_and_can_be_set(client):
    assert make_deal(client, stage="negotiation")["probability"] == 60
    assert make_deal(client, stage="negotiation", probability=75)["probability"] == 75


def test_r3_required_fields(client):
    errors = errors_by_field(client.post("/api/deals", json={}))
    assert {"name", "stage", "value"} <= set(errors)


@pytest.mark.parametrize("value", [-1, 1.5, "lots"])
def test_r3_value_whole_dollars_zero_or_more(client, value):
    errors = errors_by_field(
        client.post("/api/deals", json={"name": "X", "stage": "new", "value": value})
    )
    assert "value" in errors


def test_r3_value_zero_allowed(client):
    assert make_deal(client, value=0)["value"] == 0


@pytest.mark.parametrize("probability", [-1, 101])
def test_r3_probability_from_0_to_100(client, probability):
    body = {"name": "X", "stage": "new", "value": 1, "probability": probability}
    assert "probability" in errors_by_field(client.post("/api/deals", json=body))


def test_r3_stage_must_be_allowed(client):
    assert "stage" in errors_by_field(
        client.post("/api/deals", json={"name": "X", "stage": "maybe", "value": 1})
    )


def test_r3_links_must_exist(client):
    body = {"name": "X", "stage": "new", "value": 1, "contact_id": 42}
    assert "contact_id" in errors_by_field(client.post("/api/deals", json=body))


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_concern5_close_date_required_for_won_and_lost(client, stage):
    errors = errors_by_field(
        client.post("/api/deals", json={"name": "X", "stage": stage, "value": 1})
    )
    assert "close_date" in errors
    deal = make_deal(client, stage=stage, close_date="2026-11-30")
    errors = errors_by_field(client.patch(f"/api/deals/{deal['id']}", json={"close_date": None}))
    assert "close_date" in errors


def test_list_has_expected_revenue_and_is_late(client):
    make_deal(client, name="Late one", stage="proposal", value=10_000, close_date="2026-12-02")
    make_deal(
        client, name="Due today", stage="proposal", value=10_000, close_date=TODAY.isoformat()
    )
    make_deal(client, name="Won late", stage="won", value=10_000, close_date="2026-11-01")
    make_deal(client, name="No date", stage="new", value=12_345)
    rows = {r["name"]: r for r in client.get("/api/deals").json()}
    assert rows["Late one"]["is_late"] is True
    assert rows["Due today"]["is_late"] is False
    assert rows["Won late"]["is_late"] is False
    assert rows["No date"]["is_late"] is False
    assert rows["No date"]["expected_revenue"] == 1_234.5
    assert rows["Late one"]["expected_revenue"] == 4_000


def test_r5_stage_change_written_on_create(client):
    deal = make_deal(client)
    changes = stage_changes(client, deal["id"])
    assert len(changes) == 1
    assert changes[0]["description"] == "Created at New"
    assert changes[0]["from_stage"] is None and changes[0]["to_stage"] == "new"


def test_r5_r7_stage_change_through_edit(client):
    deal = make_deal(client, stage="proposal", close_date="2027-01-15")
    updated = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert updated["probability"] == 60
    assert updated["close_date"] == "2027-01-15"
    assert updated["furthest_stage"] == "negotiation"
    changes = stage_changes(client, deal["id"])
    assert changes[0]["description"] == "Moved from Proposal to Negotiation"
    assert (changes[0]["from_stage"], changes[0]["to_stage"]) == ("proposal", "negotiation")


def test_r7_no_stage_change_entry_when_stage_unchanged(client):
    deal = make_deal(client, stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "name": "Renamed"})
    assert len(stage_changes(client, deal["id"])) == 1


def test_r7_concern9_probability_changed_in_same_save_wins(client):
    deal = make_deal(client, stage="proposal")
    updated = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "negotiation", "probability": 70}
    ).json()
    assert updated["probability"] == 70


def test_r7_hand_set_probability_kept_until_stage_changes(client):
    deal = make_deal(client, stage="proposal")
    kept = client.patch(
        f"/api/deals/{deal['id']}", json={"probability": 55, "name": "Renamed"}
    ).json()
    assert kept["probability"] == 55
    moved = client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}).json()
    assert moved["probability"] == 20


def test_concern_9_probability_sent_with_stage_change_is_kept_even_if_unchanged(client):
    deal = make_deal(client, stage="proposal")
    assert deal["probability"] == 40
    moved = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "negotiation", "probability": 40}
    ).json()
    assert moved["probability"] == 40


def test_r7_close_date_sent_with_move_to_won_is_kept_even_if_unchanged(client):
    deal = make_deal(client, stage="negotiation", close_date="2026-11-20")
    won = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": "2026-11-20"}
    ).json()
    assert won["close_date"] == "2026-11-20"


def test_r7_won_sets_close_date_to_today_and_back_to_open_keeps_it(client):
    deal = make_deal(client, stage="negotiation", close_date="2027-02-01")
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert won["close_date"] == TODAY.isoformat()
    assert won["probability"] == 100
    assert won["furthest_stage"] == "won"
    reopened = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert reopened["close_date"] == TODAY.isoformat()
    assert reopened["probability"] == 40
    assert reopened["furthest_stage"] == "won"


def test_r7_lost_sets_close_date_and_keeps_furthest_open_stage(client):
    deal = make_deal(client, stage="proposal")
    lost = client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"}).json()
    assert lost["close_date"] == TODAY.isoformat()
    assert lost["probability"] == 0
    assert lost["furthest_stage"] == "proposal"


def test_r7_new_deal_goes_to_top_of_its_column(client):
    make_deal(client, name="First")
    make_deal(client, name="Second")
    make_deal(client, name="Third")
    assert column(client, "new") == ["Third", "Second", "First"]


def test_r7_stage_changed_in_form_goes_to_top_of_new_column(client):
    make_deal(client, name="A", stage="proposal")
    make_deal(client, name="B", stage="proposal")
    moving = make_deal(client, name="Mover")
    make_deal(client, name="Stays")
    client.patch(f"/api/deals/{moving['id']}", json={"stage": "proposal"})
    assert column(client, "proposal") == ["Mover", "B", "A"]
    assert column(client, "new") == ["Stays"]
    positions = sorted(
        d["position"] for d in client.get("/api/deals").json() if d["stage"] == "new"
    )
    assert positions == [0]


# R18: moves on the board


def test_r18_move_within_a_column(client):
    for name in ["D", "C", "B", "A"]:
        make_deal(client, name=name)
    ids = {d["name"]: d["id"] for d in client.get("/api/deals").json()}
    assert column(client, "new") == ["A", "B", "C", "D"]
    client.post(f"/api/deals/{ids['A']}/move", json={"stage": "new", "index": 2})
    assert column(client, "new") == ["B", "C", "A", "D"]
    client.post(f"/api/deals/{ids['D']}/move", json={"stage": "new", "index": 0})
    assert column(client, "new") == ["D", "B", "C", "A"]
    client.post(f"/api/deals/{ids['D']}/move", json={"stage": "new", "index": 3})
    assert column(client, "new") == ["B", "C", "A", "D"]
    stays = stage_changes(client, ids["A"])
    assert len(stays) == 1  # no stage-change entry for a move within a column


def test_r18_move_between_columns_to_top_middle_and_bottom(client):
    for name in ["P3", "P2", "P1"]:
        make_deal(client, name=name, stage="proposal")
    for name in ["N3", "N2", "N1"]:
        make_deal(client, name=name)
    ids = {d["name"]: d["id"] for d in client.get("/api/deals").json()}
    client.post(f"/api/deals/{ids['N1']}/move", json={"stage": "proposal", "index": 1})
    assert column(client, "proposal") == ["P1", "N1", "P2", "P3"]
    assert column(client, "new") == ["N2", "N3"]
    client.post(f"/api/deals/{ids['N2']}/move", json={"stage": "proposal", "index": 0})
    assert column(client, "proposal") == ["N2", "P1", "N1", "P2", "P3"]
    client.post(f"/api/deals/{ids['N3']}/move", json={"stage": "proposal", "index": 99})
    assert column(client, "proposal") == ["N2", "P1", "N1", "P2", "P3", "N3"]
    assert column(client, "new") == []
    positions = sorted(
        d["position"] for d in client.get("/api/deals").json() if d["stage"] == "proposal"
    )
    assert positions == list(range(6))


def test_r18_r7_move_applies_stage_rules(client):
    deal = make_deal(client, stage="negotiation", probability=75, close_date="2027-03-01")
    moved = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0}).json()
    assert moved["stage"] == "won"
    assert moved["probability"] == 100
    assert moved["close_date"] == TODAY.isoformat()
    assert stage_changes(client, deal["id"])[0]["description"] == "Moved from Negotiation to Won"
    back = client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "index": 0}
    ).json()
    assert back["probability"] == 20
    assert back["close_date"] == TODAY.isoformat()


def test_r18_move_into_empty_column(client):
    deal = make_deal(client)
    moved = client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "index": 0}
    ).json()
    assert moved["stage"] == "qualified" and moved["position"] == 0


def test_r18_move_validation(client):
    deal = make_deal(client)
    assert (
        client.post(f"/api/deals/{deal['id']}/move", json={"stage": "nope", "index": 0}).status_code
        == 422
    )
    assert (
        client.post(f"/api/deals/{deal['id']}/move", json={"stage": "new", "index": -1}).status_code
        == 422
    )
    assert client.post("/api/deals/999/move", json={"stage": "new", "index": 0}).status_code == 404


def test_failed_save_changes_nothing(client):
    deal = make_deal(client, stage="won", close_date="2026-11-01")
    before = client.get(f"/api/deals/{deal['id']}").json()
    client.patch(f"/api/deals/{deal['id']}", json={"close_date": None, "name": "Changed"})
    assert client.get(f"/api/deals/{deal['id']}").json() == before


def test_update_fields(client):
    org = make_org(client)
    contact = make_contact(client)
    deal = make_deal(client)
    updated = client.patch(
        f"/api/deals/{deal['id']}",
        json={
            "name": "Renamed",
            "value": 52_000,
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "close_date": "2027-01-31",
        },
    ).json()
    assert updated["name"] == "Renamed"
    assert updated["value"] == 52_000
    assert updated["organization_name"] == "Acme Logistics"
    assert updated["contact_name"] == "Priya Shah"
    cleared = client.patch(
        f"/api/deals/{deal['id']}", json={"organization_id": None, "contact_id": None}
    ).json()
    assert cleared["organization_id"] is None and cleared["contact_id"] is None
    assert "value" in errors_by_field(
        client.patch(f"/api/deals/{deal['id']}", json={"value": None})
    )


def test_r11_delete_removes_activities_and_stage_changes(client):
    deal = make_deal(client)
    other = make_deal(client, name="Other")
    make_activity(client, deal_id=deal["id"])
    make_activity(client, deal_id=deal["id"], description="Second")
    kept = make_activity(client, deal_id=other["id"])
    assert client.get(f"/api/deals/{deal['id']}/delete-impact").json() == {"activities": 2}
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    assert client.get(f"/api/deals/{deal['id']}/timeline").status_code == 404
    other_timeline = client.get(f"/api/deals/{other['id']}/timeline").json()
    assert kept["id"] in [e["id"] for e in other_timeline if e["kind"] == "activity"]
    assert client.patch(f"/api/activities/{kept['id']}", json={"done": True}).status_code == 200
    assert client.get("/api/dashboard").json()["recent"][0]["deal"]["name"] == "Other"
    assert column(client, "new") == ["Other"]
