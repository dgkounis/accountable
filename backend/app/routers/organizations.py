"""Organization endpoints (D3)."""

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import Connection, case, delete, func, select, update

from backend.app import clock, rules
from backend.app.auth import CurrentUser
from backend.app.authors import added_by, changed_by, record_authors
from backend.app.db import Conn, contacts, deals, insert_row, organizations
from backend.app.routers.contacts import list_contacts
from backend.app.routers.deals import list_deals
from backend.app.schemas import (
    OrganizationCreate,
    OrganizationDeleteImpact,
    OrganizationDetail,
    OrganizationOut,
    OrganizationUpdate,
    TimelineEntry,
)
from backend.app.timeline import organization_timeline

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _select_organizations():
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    is_open = deals.c.stage.in_(rules.OPEN_STAGES)
    deal_figures = (
        select(
            deals.c.organization_id,
            func.sum(case((is_open, 1), else_=0)).label("open_deal_count"),
            func.sum(case((is_open, deals.c.value_cents), else_=0)).label("open_value_cents"),
        )
        .group_by(deals.c.organization_id)
        .subquery()
    )
    return (
        select(
            organizations,
            func.coalesce(contact_counts.c.contact_count, 0).label("contact_count"),
            func.coalesce(deal_figures.c.open_deal_count, 0).label("open_deal_count"),
            func.coalesce(deal_figures.c.open_value_cents, 0).label("open_value_cents"),
        )
        .outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
        .outerjoin(deal_figures, deal_figures.c.organization_id == organizations.c.id)
        .order_by(organizations.c.name, organizations.c.id)
    )


def _organization_out(row) -> OrganizationOut:
    return OrganizationOut(
        id=row.id,
        name=row.name,
        website=row.website,
        industry=row.industry,
        notes=row.notes,
        contact_count=row.contact_count,
        open_deal_count=row.open_deal_count,
        open_value=row.open_value_cents // 100,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _get_organization_out(conn: Connection, organization_id: int) -> OrganizationOut:
    row = conn.execute(
        _select_organizations().where(organizations.c.id == organization_id)
    ).one_or_none()
    if row is None:
        raise HTTPException(404, "Organization not found")
    return _organization_out(row)


@router.get("")
def get_organizations(conn: Conn) -> list[OrganizationOut]:
    return [_organization_out(row) for row in conn.execute(_select_organizations())]


@router.post("", status_code=201)
def create_organization(body: OrganizationCreate, conn: Conn, user: CurrentUser) -> OrganizationOut:
    now = clock.now()
    new_id = insert_row(
        conn,
        organizations,
        **body.model_dump(),
        **added_by(user),
        created_at=now,
        updated_at=now,
    )
    return _get_organization_out(conn, new_id)


@router.get("/{organization_id}")
def get_organization(organization_id: int, conn: Conn) -> OrganizationDetail:
    base = _get_organization_out(conn, organization_id)
    return OrganizationDetail(
        **base.model_dump(),
        **record_authors(conn, organizations, organization_id),
        contacts=list_contacts(conn, contacts.c.organization_id == organization_id),
        deals=list_deals(conn, deals.c.organization_id == organization_id),
    )


@router.patch("/{organization_id}")
def update_organization(
    organization_id: int, body: OrganizationUpdate, conn: Conn, user: CurrentUser
) -> OrganizationOut:
    _get_organization_out(conn, organization_id)
    data = body.model_dump(exclude_unset=True)
    if data:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**data, **changed_by(user))
        )
    return _get_organization_out(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Conn) -> Response:
    """Delete the organization. Its contacts and deals are kept, with no organization (R11)."""
    _get_organization_out(conn, organization_id)
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    return Response(status_code=204)


@router.get("/{organization_id}/delete-impact")
def get_delete_impact(organization_id: int, conn: Conn) -> OrganizationDeleteImpact:
    _get_organization_out(conn, organization_id)
    contact_count = conn.execute(
        select(func.count())
        .select_from(contacts)
        .where(contacts.c.organization_id == organization_id)
    ).scalar_one()
    deal_count = conn.execute(
        select(func.count()).select_from(deals).where(deals.c.organization_id == organization_id)
    ).scalar_one()
    return OrganizationDeleteImpact(contacts=contact_count, deals=deal_count)


@router.get("/{organization_id}/timeline")
def get_timeline(organization_id: int, conn: Conn) -> list[TimelineEntry]:
    _get_organization_out(conn, organization_id)
    return organization_timeline(conn, organization_id)
