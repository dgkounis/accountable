"""Serving the built frontend alongside the API, as on Render (D16)."""

import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.tests.conftest import LOCAL_URL, FakeSigningKeys

INDEX = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def dist(tmp_path):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(INDEX, encoding="utf-8")
    (folder / "assets" / "app.js").write_text("console.log('app')", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("outside the build", encoding="utf-8")
    return folder


def serving(db_url, frontend_dir) -> TestClient:
    app = create_app(
        db_url, load_sample_data=False, signing_keys=FakeSigningKeys(), frontend_dir=frontend_dir
    )
    return TestClient(app, base_url=LOCAL_URL)


def test_d16_files_from_the_built_frontend_are_served_without_signing_in(db_url, dist):
    with serving(db_url, dist) as client:
        script = client.get("/assets/app.js")
        assert script.status_code == 200
        assert script.text == "console.log('app')"
        home = client.get("/")
        assert home.status_code == 200
        assert home.text == INDEX


def test_d16_an_app_path_gets_index_html_so_a_refresh_works(db_url, dist):
    with serving(db_url, dist) as client:
        for path in ("/deals/5", "/contacts?q=priya", "/no-such-page"):
            response = client.get(path)
            assert response.status_code == 200, path
            assert response.text == INDEX


def test_d16_an_unknown_api_path_still_gets_a_json_404(db_url, dist):
    with serving(db_url, dist) as client:
        for path in ("/api/no-such-thing", "/api"):
            response = client.get(path)
            assert response.status_code == 404, path
            assert response.json() == {"detail": "Not Found"}


def test_d16_api_routes_still_need_a_token(db_url, dist):
    with serving(db_url, dist) as client:
        assert client.get("/api/meta").status_code == 401


def test_d16_nothing_outside_the_build_is_served(db_url, dist):
    with serving(db_url, dist) as client:
        response = client.get("/..%2Fsecret.txt")
        assert response.text == INDEX


def test_d16_without_a_built_frontend_only_the_api_is_served(db_url, tmp_path):
    with serving(db_url, tmp_path / "missing") as client:
        assert client.get("/").status_code == 404
        assert client.get("/deals/5").status_code == 404
        assert client.get("/api/meta").status_code == 401
