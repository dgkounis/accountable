"""Shared fixtures: a fresh temporary database, signed-in API clients and a fixed clock.

Tokens are signed with a key made here, and the app checks them against that key, so no
test reaches Supabase or the network (decision 16).
"""

import shutil
import time
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from backend.app import clock
from backend.app.auth import SigningKeys
from backend.app.db import create_db_engine, upgrade_database
from backend.app.main import create_app

TODAY = date(2026, 12, 3)  # a Thursday
NOW = datetime(2026, 12, 3, 15, 0, tzinfo=UTC)
# The backend answers only to local host names (test_security.py), so test clients use one.
LOCAL_URL = "http://localhost"
# Never reached: tokens are checked against FakeSigningKeys, and this only sets the issuer.
SUPABASE_URL = "https://project.supabase.invalid"
ISSUER = f"{SUPABASE_URL}/auth/v1"
KEY_ID = "test-key"

FIRST_USER = {"sub": "user-priya", "name": "Priya Shah", "email": "priya@example.com"}
SECOND_USER = {"sub": "user-sam", "name": "Sam Lee", "email": "sam@example.com"}

# One EC key for the whole session: making keys is slow, and every unit test must be quick.
SIGNING_KEY = ec.generate_private_key(ec.SECP256R1())


@dataclass
class FakeSigningKeys:
    """Public keys by key id, standing in for Supabase's published keys."""

    keys: dict[str, Any] = field(default_factory=lambda: {KEY_ID: SIGNING_KEY.public_key()})

    def key_for(self, token: str) -> Any:
        kid = jwt.get_unverified_header(token).get("kid")
        if kid not in self.keys:
            raise jwt.PyJWKClientError(f"No key {kid}")
        return self.keys[kid]


def make_token(
    sub: str = FIRST_USER["sub"],
    name: str | None = FIRST_USER["name"],
    email: str | None = FIRST_USER["email"],
    *,
    key: Any = SIGNING_KEY,
    kid: str = KEY_ID,
    algorithm: str = "ES256",
    expires_in: int = 3600,
    audience: str = "authenticated",
    issuer: str = ISSUER,
) -> str:
    """A token shaped like Supabase's, signed with the test key unless told otherwise."""
    claims: dict[str, Any] = {
        "sub": sub,
        "aud": audience,
        "iss": issuer,
        "exp": int(time.time()) + expires_in,
        "role": "authenticated",
        "user_metadata": {"display_name": name} if name else {},
    }
    if email:
        claims["email"] = email
    return jwt.encode(claims, key, algorithm=algorithm, headers={"kid": kid})


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(autouse=True)
def no_real_settings(monkeypatch):
    """No test uses the shell's database or Supabase project."""
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("RENDER_EXTERNAL_HOSTNAME", raising=False)
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch):
    """Fix the server's date and the current time. X-Local-Date still works as it would."""
    monkeypatch.setattr(clock, "server_today", lambda: TODAY)
    monkeypatch.setattr(clock, "now", lambda: NOW)


def sqlite_url(path) -> str:
    return f"sqlite:///{path.as_posix()}"


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    """An empty database brought up to date once, copied for each test to save time."""
    path = tmp_path_factory.mktemp("template") / "template.db"
    eng = create_db_engine(sqlite_url(path))
    upgrade_database(eng)
    eng.dispose()
    return path


@pytest.fixture
def db_url(tmp_path, template_db) -> str:
    """A fresh, empty, up-to-date database file for this test."""
    path = tmp_path / "test.db"
    shutil.copyfile(template_db, path)
    return sqlite_url(path)


@pytest.fixture
def test_keys() -> FakeSigningKeys:
    return FakeSigningKeys()


def make_app(db_url: str, keys: SigningKeys | None = None, **options):
    """The app on this database, checking tokens against the test key."""
    return create_app(db_url, signing_keys=keys or FakeSigningKeys(), frontend_dir=None, **options)


def signed_in_client(app) -> TestClient:
    """A client for this app signed in as Priya Shah. Use it in a `with` block."""
    return TestClient(app, base_url=LOCAL_URL, headers=bearer(make_token()))


@pytest.fixture
def app(db_url, test_keys):
    """The app on an empty, up-to-date database."""
    return make_app(db_url, test_keys, load_sample_data=False)


@pytest.fixture
def client(app):
    """An API client signed in as Priya Shah."""
    with signed_in_client(app) as test_client:
        yield test_client


@pytest.fixture
def second_client(app, client):
    """An API client signed in as Sam Lee, on the same app and database as `client`."""
    token = make_token(SECOND_USER["sub"], SECOND_USER["name"], SECOND_USER["email"])
    yield TestClient(app, base_url=LOCAL_URL, headers=bearer(token))


@pytest.fixture
def anon_client(app):
    """An API client with no token."""
    with TestClient(app, base_url=LOCAL_URL) as test_client:
        yield test_client


@pytest.fixture
def sample_client(db_url, test_keys):
    """A signed-in API client on a database filled with the sample data at startup."""
    with signed_in_client(make_app(db_url, test_keys)) as test_client:
        yield test_client


@pytest.fixture
def engine(db_url):
    """An engine on an empty, up-to-date database, for tests that work below the API."""
    eng = create_db_engine(db_url)
    upgrade_database(eng)
    yield eng
    eng.dispose()
