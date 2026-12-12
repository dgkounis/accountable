"""The token check on every API route, and the user it gives (D14, R25, R27, decision 14)."""

import re
import time
from datetime import timedelta

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy import select

from backend.app import clock
from backend.app.auth import SupabaseSigningKeys
from backend.app.db import users
from backend.tests.conftest import (
    KEY_ID,
    LOCAL_URL,
    NOW,
    SIGNING_KEY,
    SUPABASE_URL,
    bearer,
    make_app,
    make_token,
)

OTHER_KEY = ec.generate_private_key(ec.SECP256R1())


def api_routes(app) -> list[tuple[str, str]]:
    """Every API route the app describes, so a new route can't be missed."""
    found = []
    for path, operations in app.openapi()["paths"].items():
        if path.startswith("/api"):
            concrete = re.sub(r"\{[^}]+\}", "1", path)
            found.extend((method.upper(), concrete) for method in operations)
    return found


BAD_TOKENS = {
    "expired": lambda: make_token(expires_in=-60),
    "signed with another key": lambda: make_token(key=OTHER_KEY),
    "signed with a shared secret (HS256)": lambda: make_token(
        key="a-shared-secret-of-thirty-two-bytes", algorithm="HS256"
    ),
    "for another audience": lambda: make_token(audience="anon"),
    "from another issuer": lambda: make_token(issuer="https://other.supabase.invalid/auth/v1"),
    "naming an unknown key": lambda: make_token(kid="unknown"),
    "not a token": lambda: "not-a-token",
}


def test_r27_every_api_route_refuses_without_a_token(anon_client):
    routes = api_routes(anon_client.app)
    assert len(routes) > 20
    for method, path in routes:
        response = anon_client.request(method, path)
        assert response.status_code == 401, (method, path, response.text)
        assert response.json() == {"detail": "Sign in to continue"}
        assert response.headers["www-authenticate"] == "Bearer"


@pytest.mark.parametrize("problem", BAD_TOKENS)
def test_d14_every_api_route_refuses_a_bad_token(anon_client, problem):
    headers = bearer(BAD_TOKENS[problem]())
    for method, path in api_routes(anon_client.app):
        response = anon_client.request(method, path, headers=headers)
        assert response.status_code == 401, (problem, method, path, response.text)
        assert response.json() == {"detail": "Sign in to continue"}


@pytest.mark.parametrize("header", ["Token abc", "Bearer", "Bearer   ", "abc"])
def test_d14_a_header_that_isnt_a_bearer_token_is_refused(anon_client, header):
    response = anon_client.get("/api/meta", headers={"Authorization": header})
    assert response.status_code == 401


def test_d14_a_good_token_is_accepted(anon_client):
    response = anon_client.get("/api/meta", headers=bearer(make_token()))
    assert response.status_code == 200


def test_d14_get_me_returns_the_signed_in_user(client):
    assert client.get("/api/me").json() == {
        "id": "user-priya",
        "name": "Priya Shah",
        "email": "priya@example.com",
    }


def test_decision_14_the_name_is_the_email_when_there_is_no_display_name(anon_client):
    token = make_token("user-x", name=None, email="x@example.com")
    me = anon_client.get("/api/me", headers=bearer(token)).json()
    assert me == {"id": "user-x", "name": "x@example.com", "email": "x@example.com"}


def _user_rows(client) -> dict[str, tuple]:
    with client.app.state.engine.connect() as conn:
        rows = conn.execute(select(users.c.id, users.c.name, users.c.email, users.c.updated_at))
        return {row.id: (row.name, row.email, row.updated_at) for row in rows}


def test_r25_a_new_person_s_row_is_written_and_left_alone_while_nothing_changes(
    anon_client, monkeypatch
):
    anon_client.get("/api/meta", headers=bearer(make_token()))
    assert _user_rows(anon_client)["user-priya"] == ("Priya Shah", "priya@example.com", NOW)

    later = NOW + timedelta(hours=1)
    monkeypatch.setattr(clock, "now", lambda: later)
    anon_client.get("/api/meta", headers=bearer(make_token()))
    assert _user_rows(anon_client)["user-priya"][2] == NOW


def test_r25_the_row_is_rewritten_when_the_name_or_email_changes(anon_client, monkeypatch):
    anon_client.get("/api/meta", headers=bearer(make_token()))
    later = NOW + timedelta(hours=1)
    monkeypatch.setattr(clock, "now", lambda: later)

    anon_client.get("/api/meta", headers=bearer(make_token(name="Priya Shah-Lee")))
    assert _user_rows(anon_client)["user-priya"] == ("Priya Shah-Lee", "priya@example.com", later)

    anon_client.get(
        "/api/meta", headers=bearer(make_token(name="Priya Shah-Lee", email="p@example.com"))
    )
    assert _user_rows(anon_client)["user-priya"][:2] == ("Priya Shah-Lee", "p@example.com")


def _published(key, kid: str) -> dict:
    jwk = ECAlgorithm.to_jwk(key.public_key(), as_dict=True)
    return {**jwk, "kid": kid, "alg": "ES256", "use": "sig"}


def test_d14_a_token_naming_a_new_key_makes_the_keys_be_read_again_once(db_url, monkeypatch):
    keys = SupabaseSigningKeys(SUPABASE_URL)
    published = [{"keys": [_published(OTHER_KEY, "old")]}]
    reads = []

    def fetch_data():
        reads.append(1)
        return published[0]

    monkeypatch.setattr(keys._client, "fetch_data", fetch_data)
    app = make_app(db_url, keys, load_sample_data=False)
    with TestClient(app, base_url=LOCAL_URL) as client:
        assert client.get("/api/meta", headers=bearer(make_token(key=OTHER_KEY, kid="old")))
        assert len(reads) == 1

        published[0] = {"keys": [_published(OTHER_KEY, "old"), _published(SIGNING_KEY, KEY_ID)]}
        response = client.get("/api/meta", headers=bearer(make_token()))
        assert response.status_code == 200
        assert len(reads) == 2

        assert client.get("/api/meta", headers=bearer(make_token())).status_code == 200
        assert len(reads) == 2


def test_d14_keys_that_cant_be_read_give_503_not_401(db_url, monkeypatch):
    keys = SupabaseSigningKeys(SUPABASE_URL)

    def unreachable():
        raise jwt.PyJWKClientConnectionError("no network")

    monkeypatch.setattr(keys._client, "fetch_data", unreachable)
    app = make_app(db_url, keys, load_sample_data=False)
    with TestClient(app, base_url=LOCAL_URL) as client:
        response = client.get("/api/meta", headers=bearer(make_token()))
    assert response.status_code == 503


def test_d14_without_supabase_url_sign_in_isnt_set_up(db_url, monkeypatch):
    from backend.app.main import create_app

    monkeypatch.delenv("SUPABASE_URL")
    app = create_app(db_url, load_sample_data=False, frontend_dir=None)
    with TestClient(app, base_url=LOCAL_URL) as client:
        response = client.get("/api/meta", headers=bearer(make_token()))
    assert response.status_code == 503
    assert "SUPABASE_URL" in response.json()["detail"]


class _NoDatabase:
    """Stands in for the engine and fails the test if a request opens a connection."""

    def begin(self):
        raise AssertionError("a request without a good token opened a database connection")


@pytest.mark.parametrize("headers", [{}, bearer("not-a-token")])
def test_d14_a_refused_token_never_opens_a_database_connection(anon_client, headers):
    real_engine = anon_client.app.state.engine
    anon_client.app.state.engine = _NoDatabase()
    try:
        assert anon_client.get("/api/meta", headers=headers).status_code == 401
    finally:
        anon_client.app.state.engine = real_engine


def test_d14_tokens_naming_unknown_keys_read_the_keys_again_at_most_every_30_seconds(
    db_url, monkeypatch
):
    keys = SupabaseSigningKeys(SUPABASE_URL)
    reads = []

    def fetch_data():
        reads.append(1)
        keys._client._last_successful_fetch = time.monotonic()
        return {"keys": [_published(SIGNING_KEY, KEY_ID)]}

    monkeypatch.setattr(keys._client, "fetch_data", fetch_data)
    app = make_app(db_url, keys, load_sample_data=False)
    with TestClient(app, base_url=LOCAL_URL) as client:
        assert client.get("/api/meta", headers=bearer(make_token())).status_code == 200
        assert len(reads) == 1
        for kid in ("made-up-1", "made-up-2", "made-up-3"):
            response = client.get("/api/meta", headers=bearer(make_token(kid=kid)))
            assert response.status_code == 401
        assert len(reads) == 1
