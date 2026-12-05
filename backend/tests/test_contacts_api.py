"""Contact endpoints (R2, R11, D3)."""

import pytest

from backend.tests.helpers import errors_by_field, make_activity, make_contact, make_deal, make_org


def test_r2_create_and_read(client):
    org = make_org(client)
    contact = make_contact(
        client,
        email="priya@acme.example",
        phone="+1 555 0100",
        job_title="Head of IT",
        organization_id=org["id"],
        status="customer",
    )
    got = client.get(f"/api/contacts/{contact['id']}").json()
    assert got["email"] == "priya@acme.example"
    assert got["organization_name"] == "Acme Logistics"
    assert got["status"] == "customer"
    assert got["deals"] == []


def test_r2_status_starts_as_lead(client):
    assert make_contact(client)["status"] == "lead"


def test_r2_organization_is_optional(client):
    assert make_contact(client)["organization_id"] is None


def test_r2_name_required(client):
    assert (
        errors_by_field(client.post("/api/contacts", json={"name": ""}))["name"] == "Enter a name"
    )


@pytest.mark.parametrize(
    "email", ["priya", "priya@", "@acme.example", "priya@acme", "pri ya@acme.example"]
)
def test_r2_email_format(client, email):
    errors = errors_by_field(client.post("/api/contacts", json={"name": "Priya", "email": email}))
    assert errors["email"] == "Enter a valid email address"


def test_r2_status_must_be_allowed(client):
    assert "status" in errors_by_field(
        client.post("/api/contacts", json={"name": "Priya", "status": "vip"})
    )


def test_r2_organization_must_exist(client):
    assert "organization_id" in errors_by_field(
        client.post("/api/contacts", json={"name": "Priya", "organization_id": 99})
    )


def test_list_includes_organization_name(client):
    org = make_org(client)
    make_contact(client, organization_id=org["id"])
    make_contact(client, name="Lily Chen")
    rows = {r["name"]: r for r in client.get("/api/contacts").json()}
    assert rows["Priya Shah"]["organization_name"] == "Acme Logistics"
    assert rows["Lily Chen"]["organization_name"] is None


def test_detail_includes_their_deals(client):
    contact = make_contact(client)
    make_deal(client, contact_id=contact["id"])
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert [d["name"] for d in detail["deals"]] == ["Fleet tracking rollout"]


def test_update(client):
    contact = make_contact(client)
    response = client.patch(
        f"/api/contacts/{contact['id']}", json={"status": "qualified", "email": "p@x.example"}
    )
    assert response.json()["status"] == "qualified"
    assert response.json()["email"] == "p@x.example"
    assert "status" in errors_by_field(
        client.patch(f"/api/contacts/{contact['id']}", json={"status": None})
    )


def test_r11_delete_removes_activities_and_keeps_deals_with_no_main_contact(client):
    contact = make_contact(client)
    deal = make_deal(client, contact_id=contact["id"])
    make_activity(client, contact_id=contact["id"])
    make_activity(client, contact_id=contact["id"], description="Second")
    deal_activity = make_activity(client, deal_id=deal["id"])
    assert client.get(f"/api/contacts/{contact['id']}/delete-impact").json() == {
        "activities": 2,
        "deals": 1,
    }

    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404
    kept = client.get(f"/api/deals/{deal['id']}").json()
    assert kept["contact_id"] is None
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [e["id"] for e in timeline if e["kind"] == "activity"] == [deal_activity["id"]]


def test_not_found(client):
    assert client.get("/api/contacts/999").status_code == 404
    assert client.get("/api/contacts/999/timeline").status_code == 404
