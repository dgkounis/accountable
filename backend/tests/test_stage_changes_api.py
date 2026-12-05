"""Editing and deleting stage-change entries (R5, concern 4)."""

from backend.tests.helpers import errors_by_field, make_deal


def entries(client, deal_id):
    return [
        e
        for e in client.get(f"/api/deals/{deal_id}/timeline").json()
        if e["kind"] == "stage_change"
    ]


def test_r5_wording_and_time_can_be_edited(client):
    deal = make_deal(client)
    entry = entries(client, deal["id"])[0]
    response = client.patch(
        f"/api/stage-changes/{entry['id']}",
        json={
            "description": "Created after the trade show",
            "changed_at": "2026-11-20T16:00:00+01:00",
        },
    )
    assert response.status_code == 200
    assert response.json()["description"] == "Created after the trade show"
    assert response.json()["changed_at"] == "2026-11-20T15:00:00Z"
    assert entries(client, deal["id"])[0]["description"] == "Created after the trade show"


def test_concern4_stages_cannot_be_edited(client):
    deal = make_deal(client)
    entry = entries(client, deal["id"])[0]
    response = client.patch(f"/api/stage-changes/{entry['id']}", json={"to_stage": "won"})
    assert response.status_code == 422
    assert entries(client, deal["id"])[0]["to_stage"] == "new"
    assert "description" in errors_by_field(
        client.patch(f"/api/stage-changes/{entry['id']}", json={"description": " "})
    )


def test_concern4_deleting_an_entry_leaves_the_deal_and_funnel_unchanged(client):
    deal = make_deal(client, stage="proposal", value=10_000)
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    before_deal = client.get(f"/api/deals/{deal['id']}").json()
    before_funnel = client.get("/api/dashboard").json()["funnel"]
    for entry in entries(client, deal["id"]):
        assert client.delete(f"/api/stage-changes/{entry['id']}").status_code == 204
    assert entries(client, deal["id"]) == []
    assert client.get(f"/api/deals/{deal['id']}").json() == before_deal
    assert client.get("/api/dashboard").json()["funnel"] == before_funnel


def test_concern4_editing_an_entry_leaves_the_deal_unchanged(client):
    deal = make_deal(client, stage="negotiation", close_date="2027-01-10")
    before = client.get(f"/api/deals/{deal['id']}").json()
    entry = entries(client, deal["id"])[0]
    client.patch(f"/api/stage-changes/{entry['id']}", json={"description": "Changed"})
    assert client.get(f"/api/deals/{deal['id']}").json() == before


def test_not_found(client):
    assert client.patch("/api/stage-changes/999", json={"description": "x"}).status_code == 404
    assert client.delete("/api/stage-changes/999").status_code == 404
