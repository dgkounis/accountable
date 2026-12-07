"""GET /api/search: organizations, contacts and deals whose name contains the text (R29, D15)."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import ColumnElement, Connection, Table, func, select

from backend.app.db import Conn, contacts, deals, organizations
from backend.app.schemas import (
    SearchContact,
    SearchDeal,
    SearchOrganization,
    SearchResults,
)

router = APIRouter(prefix="/api", tags=["search"])

# One more than the page shows, so it knows whether there are more (D15).
LIMIT = 6
ESCAPE = "\\"


def _pattern(text: str) -> str:
    """`%text%`, with the characters LIKE treats specially escaped, so they match themselves."""
    for special in (ESCAPE, "%", "_"):
        text = text.replace(special, ESCAPE + special)
    return f"%{text}%"


def _name_matches(table: Table, pattern: str) -> ColumnElement[bool]:
    """lower(name) LIKE lower(pattern): the same on SQLite (Python's lower) and Postgres."""
    return func.lower(table.c.name).like(func.lower(pattern), escape=ESCAPE)


def _by_name(table: Table):
    return (func.lower(table.c.name), table.c.name, table.c.id)


def _organizations(conn: Connection, pattern: str) -> list[SearchOrganization]:
    stmt = (
        select(organizations.c.id, organizations.c.name, organizations.c.industry)
        .where(_name_matches(organizations, pattern))
        .order_by(*_by_name(organizations))
        .limit(LIMIT)
    )
    return [SearchOrganization.model_validate(row._asdict()) for row in conn.execute(stmt)]


def _contacts(conn: Connection, pattern: str) -> list[SearchContact]:
    stmt = (
        select(contacts.c.id, contacts.c.name, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        .where(_name_matches(contacts, pattern))
        .order_by(*_by_name(contacts))
        .limit(LIMIT)
    )
    return [SearchContact.model_validate(row._asdict()) for row in conn.execute(stmt)]


def _deals(conn: Connection, pattern: str) -> list[SearchDeal]:
    stmt = (
        select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            organizations.c.name.label("organization_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .where(_name_matches(deals, pattern))
        .order_by(*_by_name(deals))
        .limit(LIMIT)
    )
    return [SearchDeal.model_validate(row._asdict()) for row in conn.execute(stmt)]


@router.get("/search")
def search(conn: Conn, q: Annotated[str, Query(max_length=200)] = "") -> SearchResults:
    text = q.strip()
    if not text:
        return SearchResults(organizations=[], contacts=[], deals=[])
    pattern = _pattern(text)
    return SearchResults(
        organizations=_organizations(conn, pattern),
        contacts=_contacts(conn, pattern),
        deals=_deals(conn, pattern),
    )
