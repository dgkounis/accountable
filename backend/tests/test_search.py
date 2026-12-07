"""Search in the top bar (R29, D15)."""

import pytest

from backend.tests.helpers import make_contact, make_deal, make_org


def search(client, q: str) -> dict:
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200, response.text
    return response.json()


def names(results: dict, kind: str) -> list[str]:
    return [r["name"] for r in results[kind]]


def test_r29_part_of_a_name_in_any_case_finds_each_kind_of_record(client):
    org = make_org(client, name="Acme Logistics", industry="Logistics")
    make_contact(client, name="Lily Acmeson", organization_id=org["id"])
    make_deal(client, name="ACME fleet rollout", organization_id=org["id"])
    make_org(client, name="Unrelated Co")

    results = search(client, "aCmE")
    assert names(results, "organizations") == ["Acme Logistics"]
    assert names(results, "contacts") == ["Lily Acmeson"]
    assert names(results, "deals") == ["ACME fleet rollout"]


def test_d15_each_result_has_the_fields_the_panel_shows(client):
    org = make_org(client, name="Acme Logistics", industry="Logistics")
    contact = make_contact(client, name="Acme Buyer", organization_id=org["id"])
    deal = make_deal(client, name="Acme renewal", stage="proposal", organization_id=org["id"])
    make_contact(client, name="Acme Freelancer")

    results = search(client, "acme")
    assert results["organizations"] == [
        {"id": org["id"], "name": "Acme Logistics", "industry": "Logistics"}
    ]
    assert results["contacts"] == [
        {"id": contact["id"], "name": "Acme Buyer", "organization_name": "Acme Logistics"},
        {"id": results["contacts"][1]["id"], "name": "Acme Freelancer", "organization_name": None},
    ]
    assert results["deals"] == [
        {
            "id": deal["id"],
            "name": "Acme renewal",
            "stage": "proposal",
            "organization_name": "Acme Logistics",
        }
    ]


def test_r29_letters_with_accents_match_in_any_case(client):
    make_contact(client, name="ZOË Adams")
    assert names(search(client, "zoë"), "contacts") == ["ZOË Adams"]


@pytest.mark.parametrize(("text", "found"), [("100%", ["100% Uptime"]), ("a_b", ["a_b Labs"])])
def test_d15_percent_and_underscore_match_themselves(client, text, found):
    for name in ("100% Uptime", "1000 Uptime", "a_b Labs", "axb Labs"):
        make_org(client, name=name)
    assert names(search(client, text), "organizations") == found


def test_d15_a_backslash_matches_itself(client):
    make_org(client, name="Back\\slash Ltd")
    make_org(client, name="Backslash Ltd")
    assert names(search(client, "k\\s"), "organizations") == ["Back\\slash Ltd"]


def test_d15_at_most_6_of_each_sorted_by_name(client):
    for name in ("Delta", "alpha", "Golf", "Charlie", "Echo", "Bravo", "Foxtrot", "Hotel"):
        make_org(client, name=f"{name} Partners")
    found = names(search(client, "partners"), "organizations")
    assert found == [
        "alpha Partners",
        "Bravo Partners",
        "Charlie Partners",
        "Delta Partners",
        "Echo Partners",
        "Foxtrot Partners",
    ]


def test_d15_spaces_around_the_text_are_ignored(client):
    make_org(client, name="Acme Logistics")
    assert names(search(client, "  acme  "), "organizations") == ["Acme Logistics"]


@pytest.mark.parametrize("q", ["", "   "])
def test_d15_an_empty_search_gives_three_empty_lists(client, q):
    make_org(client, name="Acme Logistics")
    assert search(client, q) == {"organizations": [], "contacts": [], "deals": []}


def test_d15_no_q_at_all_gives_three_empty_lists(client):
    assert client.get("/api/search").json() == {"organizations": [], "contacts": [], "deals": []}
