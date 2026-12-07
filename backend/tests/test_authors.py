"""Who added and last changed each record, and who made each stage change (R26, D2, D3)."""

from sqlalchemy import select

from backend.app.db import activities, stage_changes
from backend.tests.helpers import make_activity, make_contact, make_deal, make_org

PRIYA = {"id": "user-priya", "name": "Priya Shah"}
SAM = {"id": "user-sam", "name": "Sam Lee"}


def authors(record: dict) -> tuple[dict, dict]:
    return record["created_by"], record["updated_by"]


def test_r26_an_organization_records_who_added_and_last_changed_it(client, second_client):
    org = make_org(client)
    assert authors(client.get(f"/api/organizations/{org['id']}").json()) == (PRIYA, PRIYA)
    second_client.patch(f"/api/organizations/{org['id']}", json={"industry": "Logistics"})
    assert authors(client.get(f"/api/organizations/{org['id']}").json()) == (PRIYA, SAM)


def test_r26_a_contact_records_who_added_and_last_changed_it(client, second_client):
    contact = make_contact(client)
    assert authors(client.get(f"/api/contacts/{contact['id']}").json()) == (PRIYA, PRIYA)
    second_client.patch(f"/api/contacts/{contact['id']}", json={"status": "customer"})
    assert authors(client.get(f"/api/contacts/{contact['id']}").json()) == (PRIYA, SAM)


def test_r26_a_deal_records_who_added_and_last_changed_it(client, second_client):
    deal = make_deal(client)
    assert authors(client.get(f"/api/deals/{deal['id']}").json()) == (PRIYA, PRIYA)
    second_client.patch(f"/api/deals/{deal['id']}", json={"value": 1_000})
    assert authors(client.get(f"/api/deals/{deal['id']}").json()) == (PRIYA, SAM)


def _activity_authors(client, activity_id: int) -> tuple[str, str]:
    with client.app.state.engine.connect() as conn:
        row = conn.execute(
            select(activities.c.created_by, activities.c.updated_by).where(
                activities.c.id == activity_id
            )
        ).one()
    return row.created_by, row.updated_by


def test_r26_an_activity_records_who_added_and_last_changed_it(client, second_client):
    deal = make_deal(client)
    activity = make_activity(client, deal_id=deal["id"])
    assert _activity_authors(client, activity["id"]) == ("user-priya", "user-priya")
    second_client.patch(f"/api/activities/{activity['id']}", json={"done": True})
    assert _activity_authors(client, activity["id"]) == ("user-priya", "user-sam")
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    entry = next(e for e in timeline if e["kind"] == "activity")
    assert entry["by"] == PRIYA


def test_r26_a_move_records_who_changed_the_deal_and_made_the_stage_change(client, second_client):
    deal = make_deal(client)
    second_client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "index": 0})
    assert authors(client.get(f"/api/deals/{deal['id']}").json()) == (PRIYA, SAM)
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [(e["description"], e["by"]) for e in timeline] == [
        ("Moved from New to Proposal", SAM),
        ("Created at New", PRIYA),
    ]


def test_r26_a_move_within_a_column_records_who_changed_the_deal(client, second_client):
    deal = make_deal(client)
    make_deal(client, name="Another")
    second_client.post(f"/api/deals/{deal['id']}/move", json={"stage": "new", "index": 1})
    assert authors(client.get(f"/api/deals/{deal['id']}").json()) == (PRIYA, SAM)


def test_r26_a_stage_changed_in_the_form_is_by_whoever_saved_it(client, second_client):
    deal = make_deal(client)
    second_client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert timeline[0]["by"] == SAM


def test_d2_editing_a_stage_change_entry_keeps_who_made_the_move(client, second_client):
    deal = make_deal(client)
    entry = client.get(f"/api/deals/{deal['id']}/timeline").json()[0]
    response = second_client.patch(
        f"/api/stage-changes/{entry['id']}", json={"description": "Opened at the fair"}
    )
    assert response.status_code == 200
    with client.app.state.engine.connect() as conn:
        by = conn.execute(
            select(stage_changes.c.changed_by).where(stage_changes.c.id == entry["id"])
        ).scalar_one()
    assert by == "user-priya"


def test_r26_authors_sent_in_a_request_are_ignored(client):
    claimed = {"created_by": "user-sam", "updated_by": "user-sam", "by": "user-sam"}
    org = make_org(client, **claimed)
    contact = make_contact(client, **claimed)
    deal = make_deal(client, **claimed)
    activity = make_activity(client, deal_id=deal["id"], **claimed)
    client.patch(f"/api/organizations/{org['id']}", json={"name": "Renamed", **claimed})
    assert authors(client.get(f"/api/organizations/{org['id']}").json()) == (PRIYA, PRIYA)
    assert authors(client.get(f"/api/contacts/{contact['id']}").json()) == (PRIYA, PRIYA)
    assert authors(client.get(f"/api/deals/{deal['id']}").json()) == (PRIYA, PRIYA)
    assert _activity_authors(client, activity["id"]) == ("user-priya", "user-priya")


def test_r26_other_unknown_fields_are_still_refused(client):
    response = client.post("/api/organizations", json={"name": "Acme", "colour": "red"})
    assert response.status_code == 422


def test_r19_recent_activity_says_who_added_each_entry(client, second_client):
    deal = make_deal(client)
    make_activity(second_client, deal_id=deal["id"], occurred_at="2026-12-03T14:00:00Z")
    recent = client.get("/api/dashboard").json()["recent"]
    assert [(e["kind"], e["by"]) for e in recent] == [("stage_change", PRIYA), ("activity", SAM)]


def test_decision_14_sample_data_is_by_sample_data(sample_client):
    deal = sample_client.get("/api/deals").json()[0]
    detail = sample_client.get(f"/api/deals/{deal['id']}").json()
    sample = {"id": "sample-data", "name": "Sample data"}
    assert authors(detail) == (sample, sample)
    timeline = sample_client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert {e["by"]["name"] for e in timeline} == {"Sample data"}


def test_d9_a_new_record_has_not_been_changed_since_it_was_added(client):
    for path, record in (
        ("organizations", make_org(client)),
        ("contacts", make_contact(client)),
        ("deals", make_deal(client)),
    ):
        read = client.get(f"/api/{path}/{record['id']}").json()
        assert read["updated_at"] == read["created_at"], path
