"""Small helpers for building known data through the API."""


def make_org(client, **fields) -> dict:
    body = {"name": "Acme Logistics", **fields}
    response = client.post("/api/organizations", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def make_contact(client, **fields) -> dict:
    body = {"name": "Priya Shah", **fields}
    response = client.post("/api/contacts", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def make_deal(client, **fields) -> dict:
    body = {"name": "Fleet tracking rollout", "stage": "new", "value": 48_000, **fields}
    response = client.post("/api/deals", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def make_activity(client, **fields) -> dict:
    body = {"type": "note", "description": "Called about pricing", **fields}
    response = client.post("/api/activities", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def errors_by_field(response) -> dict[str, str]:
    assert response.status_code == 422, response.text
    return {e["loc"][-1]: e["msg"] for e in response.json()["detail"]}
