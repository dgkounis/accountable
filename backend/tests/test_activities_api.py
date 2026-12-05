"""Activity endpoints (R4, R17)."""

import pytest

from backend.tests.conftest import NOW
from backend.tests.helpers import errors_by_field, make_activity, make_contact, make_deal


def test_r4_create_on_a_contact(client):
    contact = make_contact(client)
    activity = make_activity(
        client, contact_id=contact["id"], type="call", description="Intro call\nWent well"
    )
    assert activity["contact_id"] == contact["id"] and activity["deal_id"] is None
    assert activity["type"] == "call"
    assert activity["description"] == "Intro call\nWent well"
    assert activity["done"] is False
    assert activity["follow_up_date"] is None


def test_r4_occurred_at_defaults_to_now(client):
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"])
    assert activity["occurred_at"] == NOW.isoformat().replace("+00:00", "Z")


def test_r4_create_on_a_deal_with_time_and_follow_up(client):
    deal = make_deal(client)
    activity = make_activity(
        client,
        deal_id=deal["id"],
        type="email",
        occurred_at="2026-12-01T09:30:00-05:00",
        follow_up_date="2026-12-07",
    )
    assert activity["deal_id"] == deal["id"]
    assert activity["occurred_at"] == "2026-12-01T14:30:00Z"
    assert activity["follow_up_date"] == "2026-12-07"


def test_r4_exactly_one_contact_or_deal(client):
    contact = make_contact(client)
    deal = make_deal(client)
    neither = client.post("/api/activities", json={"type": "note", "description": "x"})
    assert errors_by_field(neither)
    both = client.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "x",
            "contact_id": contact["id"],
            "deal_id": deal["id"],
        },
    )
    assert errors_by_field(both)
    missing = client.post(
        "/api/activities", json={"type": "note", "description": "x", "deal_id": 999}
    )
    assert "deal_id" in errors_by_field(missing)


@pytest.mark.parametrize(
    ("body", "field"),
    [
        ({"description": "x"}, "type"),
        ({"type": "meeting", "description": "x"}, "type"),
        ({"type": "note"}, "description"),
        ({"type": "note", "description": "   "}, "description"),
        ({"type": "note", "description": "x", "occurred_at": "2026-12-01T09:30:00"}, "occurred_at"),
    ],
)
def test_r4_validation(client, body, field):
    contact = make_contact(client)
    assert field in errors_by_field(
        client.post("/api/activities", json={**body, "contact_id": contact["id"]})
    )


def test_r17_edit_including_marking_done(client):
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"], follow_up_date="2026-12-05")
    updated = client.patch(
        f"/api/activities/{activity['id']}",
        json={"type": "call", "description": "Edited", "occurred_at": "2026-12-02T10:00:00Z"},
    ).json()
    assert (updated["type"], updated["description"], updated["occurred_at"]) == (
        "call",
        "Edited",
        "2026-12-02T10:00:00Z",
    )
    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True
    cleared = client.patch(
        f"/api/activities/{activity['id']}", json={"follow_up_date": None}
    ).json()
    assert cleared["follow_up_date"] is None
    assert "description" in errors_by_field(
        client.patch(f"/api/activities/{activity['id']}", json={"description": ""})
    )
    assert client.patch("/api/activities/999", json={"done": True}).status_code == 404


def test_r17_delete(client):
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}/timeline").json() == []
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404
