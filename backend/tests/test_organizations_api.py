"""Organization endpoints (R1, R11, D3)."""

import pytest

from backend.tests.helpers import errors_by_field, make_activity, make_contact, make_deal, make_org


def test_r1_create_and_read(client):
    org = make_org(
        client,
        website="https://acme.example",
        industry="Logistics",
        notes="Two warehouses.\nBusy in spring.",
    )
    assert org["name"] == "Acme Logistics"
    assert org["website"] == "https://acme.example"
    assert org["notes"] == "Two warehouses.\nBusy in spring."
    assert org["created_at"].endswith("Z")
    got = client.get(f"/api/organizations/{org['id']}").json()
    assert got["industry"] == "Logistics"
    assert got["contacts"] == [] and got["deals"] == []


def test_r1_only_name_is_required_and_blank_fields_become_empty(client):
    org = make_org(client, website="  ", industry="", notes=None)
    assert org["website"] is None and org["industry"] is None and org["notes"] is None


def test_r1_name_required(client):
    assert "name" in errors_by_field(client.post("/api/organizations", json={}))
    assert (
        errors_by_field(client.post("/api/organizations", json={"name": "   "}))["name"]
        == "Enter a name"
    )


def test_r1_name_at_most_200_characters(client):
    make_org(client, name="x" * 200)
    errors = errors_by_field(client.post("/api/organizations", json={"name": "x" * 201}))
    assert "200" in errors["name"]


@pytest.mark.parametrize(
    "website",
    ["acme.example", "ftp://acme.example", "https://", "http://acme", "https://acme .example"],
)
def test_r1_website_must_be_valid(client, website):
    errors = errors_by_field(
        client.post("/api/organizations", json={"name": "Acme", "website": website})
    )
    assert "web address" in errors["website"]


@pytest.mark.parametrize("website", ["http://acme.example", "https://www.acme.example/about?x=1"])
def test_r1_valid_websites_accepted(client, website):
    assert make_org(client, website=website)["website"] == website


def test_list_with_counts_and_open_value(client):
    org = make_org(client)
    other = make_org(client, name="Bramble Health")
    make_contact(client, organization_id=org["id"])
    make_contact(client, name="Tomas Berg", organization_id=org["id"])
    make_deal(client, organization_id=org["id"], value=10_000)
    make_deal(client, organization_id=org["id"], value=5_000, stage="proposal")
    make_deal(client, organization_id=org["id"], value=99_000, stage="won", close_date="2026-11-01")
    rows = {r["name"]: r for r in client.get("/api/organizations").json()}
    assert rows["Acme Logistics"]["contact_count"] == 2
    assert rows["Acme Logistics"]["open_deal_count"] == 2
    assert rows["Acme Logistics"]["open_value"] == 15_000
    assert rows["Bramble Health"]["contact_count"] == 0
    assert rows["Bramble Health"]["open_value"] == 0
    assert other["id"] != org["id"]


def test_detail_includes_contacts_and_deals(client):
    org = make_org(client)
    make_contact(client, organization_id=org["id"])
    make_deal(client, organization_id=org["id"])
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in detail["contacts"]] == ["Priya Shah"]
    assert [d["name"] for d in detail["deals"]] == ["Fleet tracking rollout"]
    assert detail["deals"][0]["organization_name"] == "Acme Logistics"


def test_update(client):
    org = make_org(client)
    response = client.patch(
        f"/api/organizations/{org['id']}", json={"industry": "Freight", "website": None}
    )
    assert response.status_code == 200
    assert response.json()["industry"] == "Freight"
    assert response.json()["name"] == "Acme Logistics"
    assert (
        errors_by_field(client.patch(f"/api/organizations/{org['id']}", json={"name": None}))[
            "name"
        ]
        == "Enter a name"
    )
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404


def test_r11_delete_keeps_contacts_and_deals_with_no_organization(client):
    org = make_org(client)
    contact = make_contact(client, organization_id=org["id"])
    deal = make_deal(client, organization_id=org["id"], contact_id=contact["id"])
    activity = make_activity(client, contact_id=contact["id"])
    impact = client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert impact == {"contacts": 1, "deals": 1}

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    kept_contact = client.get(f"/api/contacts/{contact['id']}").json()
    kept_deal = client.get(f"/api/deals/{deal['id']}").json()
    assert kept_contact["organization_id"] is None
    assert kept_deal["organization_id"] is None
    assert kept_deal["contact_id"] == contact["id"]
    timeline = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert activity["id"] in [e["id"] for e in timeline if e["kind"] == "activity"]


def test_not_found(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
    assert client.get("/api/organizations/999/delete-impact").status_code == 404
