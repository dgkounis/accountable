"""The FastAPI app. `python -m backend.app.main` prints the OpenAPI description."""

import json
import sys
from contextlib import asynccontextmanager
from datetime import date, timedelta
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from starlette.datastructures import Headers
from starlette.types import ASGIApp, Receive, Scope, Send

from backend.app import clock, config, seed
from backend.app.auth import SigningKeys, current_user, signed_in_user, token_check_for
from backend.app.db import create_db_engine, upgrade_database
from backend.app.routers import (
    activities,
    contacts,
    dashboard,
    deals,
    me,
    meta,
    organizations,
    search,
    stage_changes,
)

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
ROUTERS = (
    me,
    meta,
    search,
    organizations,
    contacts,
    deals,
    activities,
    stage_changes,
    dashboard,
)


def create_app(
    database_url: str | None = None,
    *,
    load_sample_data: bool = True,
    signing_keys: SigningKeys | None = None,
    frontend_dir: Path | None = FRONTEND_DIST,
) -> FastAPI:
    """Build the app.

    At startup it creates the engine from the database URL, brings the database up to
    date, and loads the sample data if the database is empty (tests can turn that off).
    Tokens are checked against Supabase's public keys, or the keys a test passes. When the
    built frontend is in `frontend_dir`, the app serves it too (D16).
    """

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = create_db_engine(database_url or config.database_url())
        upgrade_database(engine)
        with engine.begin() as conn:
            if load_sample_data and seed.is_empty(conn):
                seed.seed(conn)
        app.state.engine = engine
        app.state.token_check = token_check_for(config.supabase_url(), signing_keys)
        try:
            yield
        finally:
            engine.dispose()

    # The documentation pages are off: every API route needs a signed-in user (D1).
    app = FastAPI(
        title="Accountable",
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    app.exception_handler(RequestValidationError)(_validation_error)
    app.add_middleware(LocalDateMiddleware)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=config.allowed_hosts())
    # In this order: the token (401), then the local date (422), and only then the database.
    checks = [Depends(signed_in_user), Depends(local_date_is_valid), Depends(current_user)]
    for module in ROUTERS:
        app.include_router(module.router, dependencies=checks)
    if frontend_dir is not None and (frontend_dir / "index.html").is_file():
        _serve_frontend(app, frontend_dir.resolve())
    return app


BAD_LOCAL_DATE = "X-Local-Date must be today's date, as YYYY-MM-DD"


class LocalDateMiddleware:
    """Uses the request's `X-Local-Date` as today while it's handled (decision 10).

    Plain ASGI rather than a dependency, so the date is set before the route's thread starts
    and the thread copies it (plan risk 6). A bad date is only marked here, and refused by
    `local_date_is_valid` after the token check, so a signed-out request still gets 401.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        raw = Headers(scope=scope).get("x-local-date") if scope["type"] == "http" else None
        if raw is None:
            await self.app(scope, receive, send)
            return
        local = _parse_local_date(raw)
        if local is None:
            scope.setdefault("state", {})["bad_local_date"] = True
            await self.app(scope, receive, send)
            return
        with clock.local_date(local):
            await self.app(scope, receive, send)


def local_date_is_valid(request: Request) -> None:
    """FastAPI dependency: 422 when the request's `X-Local-Date` was refused."""
    if getattr(request.state, "bad_local_date", False):
        raise HTTPException(422, BAD_LOCAL_DATE)


def _parse_local_date(raw: str) -> date | None:
    """The date, if it's valid and within a day of the server's date in UTC."""
    try:
        local = date.fromisoformat(raw.strip())
    except ValueError:
        return None
    return local if abs(local - clock.server_today()) <= timedelta(days=1) else None


def _serve_frontend(app: FastAPI, dist: Path) -> None:
    """Files from the built frontend, and index.html for any other path outside /api (D16)."""

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def frontend(path: str) -> Response:
        if path == "api" or path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Not Found"})
        file = (dist / path).resolve()
        if path and file.is_file() and file.is_relative_to(dist):
            return FileResponse(file)
        return FileResponse(dist / "index.html")


async def _validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """422 with one plain-English error for each field, so forms can show it under the field."""
    errors = []
    for error in exc.errors():
        message = str(error.get("msg", "Check this value"))
        message = message.removeprefix("Value error, ")
        kind = error.get("type")
        limit = (error.get("ctx") or {}).get("ge", (error.get("ctx") or {}).get("le"))
        if kind == "missing":
            message = "This is required"
        elif kind == "greater_than_equal":
            message = f"Enter {limit} or more"
        elif kind == "less_than_equal":
            message = (
                f"Enter {limit:,} or less" if isinstance(limit, int) else "Enter a smaller number"
            )
        elif kind in ("int_parsing", "int_from_float", "int_type"):
            message = "Enter a whole number"
        elif kind in ("date_from_datetime_parsing", "date_parsing", "date_type"):
            message = "Enter a valid date"
        elif kind == "timezone_aware":
            message = "Enter a date and time with a time zone"
        errors.append(
            {"loc": list(error.get("loc", [])), "msg": message, "type": error.get("type")}
        )
    return JSONResponse(status_code=422, content={"detail": errors})


app = create_app()


if __name__ == "__main__":
    text = json.dumps(app.openapi(), indent=2) + "\n"
    sys.stdout.buffer.write(text.encode("utf-8"))
