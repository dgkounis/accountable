"""Deal, contact and organization timelines (R12)."""

from backend.tests.helpers import make_activity, make_contact, make_deal, make_org


def at(day: int, hour: int = 12) -> str:
    return f"2026-11-{day:02d}T{hour:02d}:00:00Z"


def summary(entries):
    return [(e["kind"], e["description"]) for e in entries]


def test_r12_deal_timeline_newest_first(client):
    deal = make_deal(client, stage="proposal")
    make_activity(client, deal_id=deal["id"], description="Older", occurred_at=at(1))
    make_activity(client, deal_id=deal["id"], description="Newer", occurred_at=at(20))
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"})  # changed now (3 Dec)
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    times = [e["at"] for e in timeline]
    assert times == sorted(times, reverse=True)
    assert summary(timeline)[0] == ("stage_change", "Moved from Proposal to Negotiation")
    assert ("activity", "Newer") in summary(timeline) and ("activity", "Older") in summary(timeline)
    assert summary(timeline).index(("activity", "Newer")) < summary(timeline).index(
        ("activity", "Older")
    )
    assert all(e["deal"]["name"] == "Fleet tracking rollout" for e in timeline)


def test_r12_contact_timeline_includes_their_deals_and_follows_main_contact(client):
    priya = make_contact(client)
    tomas = make_contact(client, name="Tomas Berg")
    deal = make_deal(client, contact_id=priya["id"])
    make_activity(client, contact_id=priya["id"], description="On Priya", occurred_at=at(5))
    make_activity(client, deal_id=deal["id"], description="On the deal", occurred_at=at(6))

    timeline = client.get(f"/api/contacts/{priya['id']}/timeline").json()
    # The deal was created today (3 Dec), after both activities.
    assert summary(timeline) == [
        ("stage_change", "Created at New"),
        ("activity", "On the deal"),
        ("activity", "On Priya"),
    ]
    deal_entry = next(e for e in timeline if e["description"] == "On the deal")
    assert deal_entry["deal"] == {"id": deal["id"], "name": "Fleet tracking rollout"}
    assert deal_entry["contact"] is None

    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": tomas["id"]})
    assert [d for _, d in summary(client.get(f"/api/contacts/{priya['id']}/timeline").json())] == [
        "On Priya"
    ]
    assert {d for _, d in summary(client.get(f"/api/contacts/{tomas['id']}/timeline").json())} == {
        "On the deal",
        "Created at New",
    }


def test_r12_organization_timeline_combines_contacts_and_deals_without_duplicates(client):
    org = make_org(client)
    other_org = make_org(client, name="Other Co")
    priya = make_contact(client, organization_id=org["id"])
    outsider = make_contact(client, name="Outsider", organization_id=other_org["id"])
    own_deal = make_deal(client, name="Own deal", organization_id=org["id"], contact_id=priya["id"])
    # A deal with no organization whose main contact works at the organization
    contact_deal = make_deal(client, name="Priya's deal", contact_id=priya["id"])
    unrelated = make_deal(
        client, name="Unrelated", organization_id=other_org["id"], contact_id=outsider["id"]
    )
    make_activity(client, contact_id=priya["id"], description="On Priya", occurred_at=at(1))
    make_activity(client, deal_id=own_deal["id"], description="On own deal", occurred_at=at(2))
    make_activity(
        client, deal_id=contact_deal["id"], description="On Priya's deal", occurred_at=at(3)
    )
    make_activity(client, contact_id=outsider["id"], description="On outsider", occurred_at=at(4))
    make_activity(client, deal_id=unrelated["id"], description="On unrelated", occurred_at=at(5))

    timeline = client.get(f"/api/organizations/{org['id']}/timeline").json()
    keys = [(e["kind"], e["id"]) for e in timeline]
    assert len(keys) == len(set(keys)), "no duplicates"
    descriptions = [e["description"] for e in timeline]
    assert sorted(descriptions) == sorted(
        ["On Priya", "On own deal", "On Priya's deal", "Created at New", "Created at New"]
    )
    times = [e["at"] for e in timeline]
    assert times == sorted(times, reverse=True)


def test_r12_entries_say_which_record_they_belong_to(client):
    contact = make_contact(client)
    deal = make_deal(client, contact_id=contact["id"])
    make_activity(client, contact_id=contact["id"])
    timeline = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    by_kind = {(e["kind"], bool(e["deal"]), bool(e["contact"])) for e in timeline}
    assert ("activity", False, True) in by_kind
    assert ("stage_change", True, False) in by_kind
    assert all(e["deal"]["id"] == deal["id"] for e in timeline if e["deal"])
