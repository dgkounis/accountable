"""Contact endpoints (D3)."""

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import ColumnElement, Connection, delete, func, select, update

from backend.app import clock
from backend.app.auth import CurrentUser
from backend.app.authors import added_by, changed_by, record_authors
from backend.app.db import Conn, activities, contacts, deals, insert_row, organizations
from backend.app.routers.deals import list_deals
from backend.app.schemas import (
    ContactCreate,
    ContactDeleteImpact,
    ContactDetail,
    ContactOut,
    ContactUpdate,
    TimelineEntry,
    field_error,
)
from backend.app.timeline import contact_timeline

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


def list_contacts(conn: Connection, where: ColumnElement[bool] | None = None) -> list[ContactOut]:
    stmt = (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        .order_by(contacts.c.name, contacts.c.id)
    )
    if where is not None:
        stmt = stmt.where(where)
    return [
        ContactOut(
            id=row.id,
            name=row.name,
            email=row.email,
            phone=row.phone,
            job_title=row.job_title,
            status=row.status,
            organization_id=row.organization_id,
            organization_name=row.organization_name,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )
        for row in conn.execute(stmt)
    ]


def _get_contact_out(conn: Connection, contact_id: int) -> ContactOut:
    found = list_contacts(conn, contacts.c.id == contact_id)
    if not found:
        raise HTTPException(404, "Contact not found")
    return found[0]


def _check_organization(conn: Connection, data: dict) -> None:
    if data.get("organization_id") is not None:
        found = conn.execute(
            select(organizations.c.id).where(organizations.c.id == data["organization_id"])
        ).first()
        if found is None:
            raise field_error("organization_id", "Choose an organization that exists")


@router.get("")
def get_contacts(conn: Conn) -> list[ContactOut]:
    return list_contacts(conn)


@router.post("", status_code=201)
def create_contact(body: ContactCreate, conn: Conn, user: CurrentUser) -> ContactOut:
    data = body.model_dump()
    _check_organization(conn, data)
    now = clock.now()
    new_id = insert_row(conn, contacts, **data, **added_by(user), created_at=now, updated_at=now)
    return _get_contact_out(conn, new_id)


@router.get("/{contact_id}")
def get_contact(contact_id: int, conn: Conn) -> ContactDetail:
    base = _get_contact_out(conn, contact_id)
    return ContactDetail(
        **base.model_dump(),
        **record_authors(conn, contacts, contact_id),
        deals=list_deals(conn, deals.c.contact_id == contact_id),
    )


@router.patch("/{contact_id}")
def update_contact(
    contact_id: int, body: ContactUpdate, conn: Conn, user: CurrentUser
) -> ContactOut:
    _get_contact_out(conn, contact_id)
    data = body.model_dump(exclude_unset=True)
    _check_organization(conn, data)
    if data:
        conn.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**data, **changed_by(user))
        )
    return _get_contact_out(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Conn) -> Response:
    """Delete the contact and their activities. Their deals are kept, with no main contact (R11)."""
    _get_contact_out(conn, contact_id)
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return Response(status_code=204)


@router.get("/{contact_id}/delete-impact")
def get_delete_impact(contact_id: int, conn: Conn) -> ContactDeleteImpact:
    _get_contact_out(conn, contact_id)
    activity_count = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    deal_count = conn.execute(
        select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)
    ).scalar_one()
    return ContactDeleteImpact(activities=activity_count, deals=deal_count)


@router.get("/{contact_id}/timeline")
def get_timeline(contact_id: int, conn: Conn) -> list[TimelineEntry]:
    _get_contact_out(conn, contact_id)
    return contact_timeline(conn, contact_id)
