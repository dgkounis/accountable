"""Deal, contact and organization timelines (R12), and recent activity (R19).

Always newest first. Each entry carries the contact or deal it belongs to, so the page
can say so when it isn't the record being viewed, and who added it or made the move (R26).
"""

from sqlalchemy import ColumnElement, Connection, false, or_, select

from backend.app.db import activities, contacts, deals, stage_changes, users
from backend.app.schemas import Ref, TimelineEntry, UserRef


def _activity_entries(
    conn: Connection, where: ColumnElement[bool], limit: int | None = None
) -> list[TimelineEntry]:
    stmt = (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
            users.c.name.label("by_name"),
        )
        .join(users, activities.c.created_by == users.c.id)
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .where(where)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )
    if limit is not None:
        stmt = stmt.limit(limit)
    return [
        TimelineEntry(
            kind="activity",
            id=row.id,
            at=row.occurred_at,
            by=UserRef(id=row.created_by, name=row.by_name),
            description=row.description,
            type=row.type,
            follow_up_date=row.follow_up_date,
            done=row.done,
            contact=Ref(id=row.contact_id, name=row.contact_name) if row.contact_id else None,
            deal=Ref(id=row.deal_id, name=row.deal_name) if row.deal_id else None,
        )
        for row in conn.execute(stmt)
    ]


def _stage_change_entries(
    conn: Connection, where: ColumnElement[bool], limit: int | None = None
) -> list[TimelineEntry]:
    stmt = (
        select(stage_changes, deals.c.name.label("deal_name"), users.c.name.label("by_name"))
        .join(deals, stage_changes.c.deal_id == deals.c.id)
        .join(users, stage_changes.c.changed_by == users.c.id)
        .where(where)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
    )
    if limit is not None:
        stmt = stmt.limit(limit)
    return [
        TimelineEntry(
            kind="stage_change",
            id=row.id,
            at=row.changed_at,
            by=UserRef(id=row.changed_by, name=row.by_name),
            description=row.description,
            from_stage=row.from_stage,
            to_stage=row.to_stage,
            deal=Ref(id=row.deal_id, name=row.deal_name),
        )
        for row in conn.execute(stmt)
    ]


def _newest_first(entries: list[TimelineEntry]) -> list[TimelineEntry]:
    return sorted(entries, key=lambda e: (e.at, e.kind == "activity", e.id), reverse=True)


def deal_timeline(conn: Connection, deal_id: int) -> list[TimelineEntry]:
    """The deal's activities and stage changes."""
    return _newest_first(
        _activity_entries(conn, activities.c.deal_id == deal_id)
        + _stage_change_entries(conn, stage_changes.c.deal_id == deal_id)
    )


def contact_timeline(conn: Connection, contact_id: int) -> list[TimelineEntry]:
    """Activities on the contact, plus everything on the deals where they're the main contact.

    Worked out each time, so changing a deal's main contact moves its entries too.
    """
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return _newest_first(
        _activity_entries(
            conn,
            or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)),
        )
        + _stage_change_entries(conn, stage_changes.c.deal_id.in_(their_deals))
    )


def organization_timeline(conn: Connection, organization_id: int) -> list[TimelineEntry]:
    """Everything on the organization's contacts' and deals' timelines, with no duplicates."""
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    its_deals = select(deals.c.id).where(
        or_(deals.c.organization_id == organization_id, deals.c.contact_id.in_(its_contacts))
    )
    return _newest_first(
        _activity_entries(
            conn,
            or_(activities.c.contact_id.in_(its_contacts), activities.c.deal_id.in_(its_deals)),
        )
        + _stage_change_entries(conn, stage_changes.c.deal_id.in_(its_deals))
    )


def recent_entries(conn: Connection, limit: int = 6) -> list[TimelineEntry]:
    """The latest entries from across the app, stage changes included."""
    everything = ~false()
    return _newest_first(
        _activity_entries(conn, everything, limit) + _stage_change_entries(conn, everything, limit)
    )[:limit]
