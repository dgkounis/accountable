"""The saved OpenAPI description matches the backend, so the frontend's types can't drift (D3)."""

import json
from pathlib import Path

from backend.app.main import app

SAVED = Path(__file__).resolve().parents[2] / "frontend" / "src" / "api" / "openapi.json"


def test_d3_saved_openapi_matches_backend():
    assert SAVED.exists(), "frontend/src/api/openapi.json is missing. Run `npm run api:types`."
    saved = json.loads(SAVED.read_text(encoding="utf-8"))
    assert saved == app.openapi(), (
        "frontend/src/api/openapi.json is out of date with the backend. Run `npm run api:types`."
    )
