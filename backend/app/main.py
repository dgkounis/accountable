"""The FastAPI app. `python -m backend.app.main` prints the OpenAPI description."""

import json
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse

from backend.app import config, seed
from backend.app.db import create_db_engine, upgrade_database
from backend.app.routers import (
    activities,
    contacts,
    dashboard,
    deals,
    meta,
    organizations,
    stage_changes,
)


def create_app(database_url: str | None = None, *, load_sample_data: bool = True) -> FastAPI:
    """Build the app.

    At startup it creates the engine from the database URL, brings the database up to
    date, and loads the sample data if the database is empty (tests can turn that off).
    """

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = create_db_engine(database_url or config.database_url())
        upgrade_database(engine)
        with engine.begin() as conn:
            if load_sample_data and seed.is_empty(conn):
                seed.seed(conn)
        app.state.engine = engine
        try:
            yield
        finally:
            engine.dispose()

    app = FastAPI(title="Accountable", version="0.1.0", lifespan=lifespan)
    app.exception_handler(RequestValidationError)(_validation_error)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=config.allowed_hosts())
    for module in (meta, organizations, contacts, deals, activities, stage_changes, dashboard):
        app.include_router(module.router)
    return app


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
