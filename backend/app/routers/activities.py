"""Activity endpoints (D3)."""

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import Connection, Table, delete, select, update

from backend.app import clock
from backend.app.auth import CurrentUser
from backend.app.authors import added_by, changed_by
from backend.app.db import Conn, activities, contacts, deals, insert_row
from backend.app.schemas import ActivityCreate, ActivityOut, ActivityUpdate, field_error

router = APIRouter(prefix="/api/activities", tags=["activities"])


def _get_activity_out(conn: Connection, activity_id: int) -> ActivityOut:
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).one_or_none()
    if row is None:
        raise HTTPException(404, "Activity not found")
    return ActivityOut.model_validate(row._asdict())


def _exists(conn: Connection, table: Table, row_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == row_id)).first() is not None


@router.post("", status_code=201)
def create_activity(body: ActivityCreate, conn: Conn, user: CurrentUser) -> ActivityOut:
    """Log an activity on exactly one contact or one deal (R4)."""
    if (body.contact_id is None) == (body.deal_id is None):
        field = "contact_id" if body.contact_id is None else "deal_id"
        raise field_error(field, "Choose one contact or one deal")
    if body.contact_id is not None and not _exists(conn, contacts, body.contact_id):
        raise field_error("contact_id", "Choose a contact that exists")
    if body.deal_id is not None and not _exists(conn, deals, body.deal_id):
        raise field_error("deal_id", "Choose a deal that exists")
    now = clock.now()
    data = body.model_dump()
    data["occurred_at"] = data["occurred_at"] or now
    new_id = insert_row(conn, activities, **data, **added_by(user), created_at=now, updated_at=now)
    return _get_activity_out(conn, new_id)


@router.patch("/{activity_id}")
def update_activity(
    activity_id: int, body: ActivityUpdate, conn: Conn, user: CurrentUser
) -> ActivityOut:
    _get_activity_out(conn, activity_id)
    data = body.model_dump(exclude_unset=True)
    if data:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**data, **changed_by(user))
        )
    return _get_activity_out(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn) -> Response:
    _get_activity_out(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
