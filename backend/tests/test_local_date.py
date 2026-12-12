"""Today is the browser's local date, sent as X-Local-Date (decision 10, D1).

The server's date is fixed at 3 December 2026 (conftest.py).
"""

import pytest

from backend.tests.helpers import make_activity, make_deal

TOMORROW = {"X-Local-Date": "2026-12-04"}
YESTERDAY = {"X-Local-Date": "2026-12-02"}


def test_decision_10_late_deals_follow_the_local_date(client):
    deal = make_deal(client, close_date="2026-12-03")
    assert client.get(f"/api/deals/{deal['id']}").json()["is_late"] is False
    assert client.get(f"/api/deals/{deal['id']}", headers=TOMORROW).json()["is_late"] is True
    listed = client.get("/api/deals", headers=TOMORROW).json()
    assert [d["is_late"] for d in listed] == [True]


def test_decision_10_follow_ups_and_the_dashboard_follow_the_local_date(client):
    deal = make_deal(client, close_date="2026-12-03")
    make_activity(client, deal_id=deal["id"], follow_up_date="2026-12-03")

    today = client.get("/api/dashboard").json()
    assert today["today"] == "2026-12-03"
    assert today["late_deal_count"] == 0
    assert (len(today["follow_ups"]["overdue"]), len(today["follow_ups"]["coming_up"])) == (0, 1)

    tomorrow = client.get("/api/dashboard", headers=TOMORROW).json()
    assert tomorrow["today"] == "2026-12-04"
    assert tomorrow["late_deal_count"] == 1
    assert (len(tomorrow["follow_ups"]["overdue"]), len(tomorrow["follow_ups"]["coming_up"])) == (
        1,
        0,
    )
    assert client.get("/api/meta", headers=TOMORROW).json()["today"] == "2026-12-04"


def test_decision_10_won_s_close_date_is_the_local_date(client):
    deal = make_deal(client, close_date="2027-01-15")
    moved = client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0}, headers=YESTERDAY
    ).json()
    assert moved["close_date"] == "2026-12-02"


def test_decision_10_no_header_means_the_server_s_date_in_utc(client):
    deal = make_deal(client, close_date="2027-01-15")
    moved = client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"}).json()
    assert moved["close_date"] == "2026-12-03"


@pytest.mark.parametrize("value", ["tomorrow", "2026-13-01", "03/12/2026", "", "2026-12-05"])
def test_decision_10_a_bad_date_or_one_more_than_a_day_away_is_refused(client, value):
    response = client.get("/api/meta", headers={"X-Local-Date": value})
    assert response.status_code == 422
    assert "X-Local-Date" in response.json()["detail"]


def test_decision_10_a_date_a_day_either_side_is_accepted(client):
    for headers in (YESTERDAY, TOMORROW):
        assert client.get("/api/meta", headers=headers).status_code == 200


def test_decision_10_signed_out_a_bad_date_still_gets_401(anon_client):
    response = anon_client.get("/api/meta", headers={"X-Local-Date": "tomorrow"})
    assert response.status_code == 401
