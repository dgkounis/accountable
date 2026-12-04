"""The backend answers only to local host names, so DNS rebinding can't read the data."""

from backend.app import config


def test_requests_for_another_host_name_are_refused(client):
    response = client.get("/api/contacts", headers={"Host": "attacker.example:8000"})
    assert response.status_code == 400


def test_the_test_clients_own_host_name_is_not_allowed_by_default(client):
    assert client.get("/api/meta", headers={"Host": "testserver"}).status_code == 400


def test_requests_for_local_host_names_are_served(client):
    for host in ("localhost:8000", "127.0.0.1:8000"):
        assert client.get("/api/meta", headers={"Host": host}).status_code == 200


def test_allowed_hosts_can_be_set_for_a_deployment(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_ALLOWED_HOSTS", "crm.example.com, localhost")
    assert config.allowed_hosts() == ["crm.example.com", "localhost"]
    monkeypatch.delenv("ACCOUNTABLE_ALLOWED_HOSTS")
    assert config.allowed_hosts() == ["localhost", "127.0.0.1"]
