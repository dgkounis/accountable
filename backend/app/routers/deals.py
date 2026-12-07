"""Deal endpoints (D3), including moves on the pipeline board.

The stage rules in R7 are applied in one place, `_change_stage`, used by create, edit and move.
"""

from datetime import date

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import ColumnElement, Connection, delete, func, insert, select, update

from backend.app import clock, rules
from backend.app.auth import CurrentUser, User
from backend.app.authors import added_by, changed_by, record_authors
from backend.app.db import (
    Conn,
    activities,
    contacts,
    deals,
    insert_row,
    organizations,
    stage_changes,
)
from backend.app.schemas import (
    DealCreate,
    DealDeleteImpact,
    DealDetail,
    DealMove,
    DealOut,
    DealUpdate,
    TimelineEntry,
    field_error,
)
from backend.app.timeline import deal_timeline

router = APIRouter(prefix="/api/deals", tags=["deals"])


def select_deals(where: ColumnElement[bool] | None = None):
    stmt = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .order_by(deals.c.stage, deals.c.position, deals.c.id)
    )
    return stmt.where(where) if where is not None else stmt


def deal_out(row, today: date) -> DealOut:
    return DealOut(
        id=row.id,
        name=row.name,
        stage=row.stage,
        furthest_stage=row.furthest_stage,
        value=row.value_cents // 100,
        probability=row.probability,
        expected_revenue=rules.expected_cents(row.value_cents, row.probability) / 100,
        close_date=row.close_date,
        is_late=rules.is_late(row.stage, row.close_date, today),
        position=row.position,
        organization_id=row.organization_id,
        organization_name=row.organization_name,
        contact_id=row.contact_id,
        contact_name=row.contact_name,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def list_deals(conn: Connection, where: ColumnElement[bool] | None = None) -> list[DealOut]:
    today = clock.today()
    return [deal_out(row, today) for row in conn.execute(select_deals(where))]


def _get_deal_row(conn: Connection, deal_id: int):
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).one_or_none()
    if row is None:
        raise HTTPException(404, "Deal not found")
    return row


def _get_deal_out(conn: Connection, deal_id: int) -> DealOut:
    row = conn.execute(select_deals(deals.c.id == deal_id)).one_or_none()
    if row is None:
        raise HTTPException(404, "Deal not found")
    return deal_out(row, clock.today())


def _check_links(conn: Connection, data: dict) -> None:
    if data.get("organization_id") is not None:
        found = conn.execute(
            select(organizations.c.id).where(organizations.c.id == data["organization_id"])
        ).first()
        if found is None:
            raise field_error("organization_id", "Choose an organization that exists")
    if data.get("contact_id") is not None:
        found = conn.execute(
            select(contacts.c.id).where(contacts.c.id == data["contact_id"])
        ).first()
        if found is None:
            raise field_error("contact_id", "Choose a contact that exists")


def _column_ids(conn: Connection, stage: str) -> list[int]:
    stmt = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return list(conn.execute(stmt).scalars())


def _write_positions(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def _record_stage_change(
    conn: Connection, user: User, deal_id: int, from_stage: str | None, to_stage: str
) -> None:
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id,
            from_stage=from_stage,
            to_stage=to_stage,
            description=rules.stage_change_description(from_stage, to_stage),
            changed_at=clock.now(),
            changed_by=user.id,
        )
    )


def _change_stage(
    conn: Connection,
    user: User,
    *,
    deal_id: int,
    from_stage: str | None,
    to_stage: str,
    furthest_stage: str | None,
    probability: int,
    probability_set_by_hand: bool,
    close_date: date | None,
    close_date_set_by_hand: bool,
    index: int,
) -> dict:
    """Apply R7 to a deal moving to `to_stage` (or being created there, when from_stage is None).

    Writes the stage-change entry, puts the deal at `index` in its new column and renumbers
    the columns it affects. Returns the probability, close date, furthest stage and
    stage to save on the deal.
    """
    outcome = rules.apply_stage_change(
        to_stage=to_stage,
        furthest_stage=furthest_stage,
        probability=probability,
        probability_set_by_hand=probability_set_by_hand,
        close_date=close_date,
        close_date_set_by_hand=close_date_set_by_hand,
        today=clock.today(),
    )
    if from_stage is not None:
        _write_positions(conn, rules.remove_from_column(_column_ids(conn, from_stage), deal_id))
    _write_positions(conn, rules.place_in_column(_column_ids(conn, to_stage), deal_id, index))
    _record_stage_change(conn, user, deal_id, from_stage, to_stage)
    return {
        "stage": to_stage,
        "probability": outcome.probability,
        "close_date": outcome.close_date,
        "furthest_stage": outcome.furthest_stage,
    }


@router.get("")
def get_deals(conn: Conn) -> list[DealOut]:
    return list_deals(conn)


@router.post("", status_code=201)
def create_deal(body: DealCreate, conn: Conn, user: CurrentUser) -> DealOut:
    _check_links(conn, body.model_dump())
    if body.stage in rules.CLOSED_STAGES and body.close_date is None:
        raise field_error("close_date", "Enter a close date for a won or lost deal")
    now = clock.now()
    deal_id = insert_row(
        conn,
        deals,
        name=body.name,
        organization_id=body.organization_id,
        contact_id=body.contact_id,
        stage=body.stage,
        furthest_stage=rules.advance_furthest_stage(None, body.stage),
        value_cents=body.value * 100,
        probability=body.probability
        if body.probability is not None
        else rules.USUAL_PROBABILITY[body.stage],
        close_date=body.close_date,
        position=0,
        created_at=now,
        updated_at=now,
        **added_by(user),
    )
    values = _change_stage(
        conn,
        user,
        deal_id=deal_id,
        from_stage=None,
        to_stage=body.stage,
        furthest_stage=None,
        probability=body.probability if body.probability is not None else 0,
        probability_set_by_hand=body.probability is not None,
        close_date=body.close_date,
        close_date_set_by_hand=body.close_date is not None,
        index=0,  # a new deal goes to the top of its column
    )
    # Keep updated_at equal to created_at: nobody has changed the new deal yet (D9).
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, updated_at=now))
    return _get_deal_out(conn, deal_id)


@router.get("/{deal_id}")
def get_deal(deal_id: int, conn: Conn) -> DealDetail:
    base = _get_deal_out(conn, deal_id)
    return DealDetail(**base.model_dump(), **record_authors(conn, deals, deal_id))


@router.patch("/{deal_id}")
def update_deal(deal_id: int, body: DealUpdate, conn: Conn, user: CurrentUser) -> DealOut:
    current = _get_deal_row(conn, deal_id)
    data = body.model_dump(exclude_unset=True)
    _check_links(conn, data)
    if "value" in data:
        data["value_cents"] = data.pop("value") * 100
    new_stage = data.get("stage", current.stage)
    if (
        new_stage == current.stage
        and new_stage in rules.CLOSED_STAGES
        and data.get("close_date", current.close_date) is None
    ):
        raise field_error("close_date", "Enter a close date for a won or lost deal")
    if new_stage != current.stage:
        data.update(
            _change_stage(
                conn,
                user,
                deal_id=deal_id,
                from_stage=current.stage,
                to_stage=new_stage,
                furthest_stage=current.furthest_stage,
                probability=data.get("probability", current.probability),
                # A probability or close date sent with the stage change was set by hand
                # (concern 9). The deal form only sends them when they were typed.
                probability_set_by_hand="probability" in data,
                close_date=data.get("close_date", current.close_date),
                close_date_set_by_hand="close_date" in data,
                index=0,  # a stage changed in the form goes to the top of its new column (R7)
            )
        )
    if data:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**data, **changed_by(user)))
    return _get_deal_out(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: DealMove, conn: Conn, user: CurrentUser) -> DealOut:
    """Put the deal at `index` in `stage` (0 is the top), applying R7 if the stage changed."""
    current = _get_deal_row(conn, deal_id)
    if body.stage == current.stage:
        _write_positions(
            conn, rules.place_in_column(_column_ids(conn, body.stage), deal_id, body.index)
        )
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(updated_at=clock.now(), **changed_by(user))
        )
    else:
        values = _change_stage(
            conn,
            user,
            deal_id=deal_id,
            from_stage=current.stage,
            to_stage=body.stage,
            furthest_stage=current.furthest_stage,
            probability=current.probability,
            probability_set_by_hand=False,
            close_date=current.close_date,
            close_date_set_by_hand=False,
            index=body.index,
        )
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(**values, **changed_by(user))
        )
    return _get_deal_out(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Conn) -> Response:
    """Delete the deal, its activities and its stage changes (R11)."""
    current = _get_deal_row(conn, deal_id)
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _write_positions(conn, _column_ids(conn, current.stage))
    return Response(status_code=204)


@router.get("/{deal_id}/delete-impact")
def get_delete_impact(deal_id: int, conn: Conn) -> DealDeleteImpact:
    _get_deal_row(conn, deal_id)
    count = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)
    ).scalar_one()
    return DealDeleteImpact(activities=count)


@router.get("/{deal_id}/timeline")
def get_timeline(deal_id: int, conn: Conn) -> list[TimelineEntry]:
    _get_deal_row(conn, deal_id)
    return deal_timeline(conn, deal_id)
