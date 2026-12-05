"""GET /api/dashboard: every figure in R19, worked out from the database on each request."""

from datetime import date, timedelta

from fastapi import APIRouter
from sqlalchemy import Connection, select

from backend.app import clock, rules
from backend.app.db import Conn, activities, contacts, deals
from backend.app.schemas import (
    Dashboard,
    FollowUp,
    FollowUps,
    FunnelStepOut,
    MonthFigures,
    Ref,
    StageFigures,
)
from backend.app.timeline import recent_entries

router = APIRouter(prefix="/api", tags=["dashboard"])


def _add_months(day: date, months: int) -> date:
    index = day.year * 12 + day.month - 1 + months
    return date(index // 12, index % 12 + 1, 1)


def _win_rate(won: int, lost: int) -> float | None:
    return round(100 * won / (won + lost), 1) if won + lost else None


def _follow_ups(conn: Connection, today: date) -> FollowUps:
    stmt = (
        select(
            activities.c.id,
            activities.c.type,
            activities.c.description,
            activities.c.follow_up_date,
            activities.c.done,
            activities.c.contact_id,
            activities.c.deal_id,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=rules.COMING_UP_DAYS),
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    overdue, coming_up = [], []
    for row in conn.execute(stmt):
        item = FollowUp(
            id=row.id,
            type=row.type,
            description=row.description,
            follow_up_date=row.follow_up_date,
            contact=Ref(id=row.contact_id, name=row.contact_name) if row.contact_id else None,
            deal=Ref(id=row.deal_id, name=row.deal_name) if row.deal_id else None,
        )
        group = rules.follow_up_group(row.follow_up_date, row.done, today)
        if group == "overdue":
            overdue.append(item)
        elif group == "coming_up":
            coming_up.append(item)
    return FollowUps(overdue=overdue, coming_up=coming_up)


@router.get("/dashboard")
def get_dashboard(conn: Conn) -> Dashboard:
    today = clock.today()
    months = rules.month_starts(today)
    window_start, window_end = months[0], _add_months(months[-1], 1)
    previous_start = _add_months(window_start, -12)

    all_deals = conn.execute(
        select(
            deals.c.stage,
            deals.c.furthest_stage,
            deals.c.value_cents,
            deals.c.probability,
            deals.c.close_date,
        )
    ).all()

    open_deals = [d for d in all_deals if rules.is_open(d.stage)]
    pipeline = rules.pipeline_by_stage((d.stage, d.value_cents, d.probability) for d in open_deals)

    revenue_by_month = {m: 0 for m in months}
    deals_by_month = {m: 0 for m in months}
    won = lost = won_before = lost_before = revenue_before = 0
    for d in all_deals:
        if d.stage not in rules.CLOSED_STAGES or d.close_date is None:
            continue
        if window_start <= d.close_date < window_end:
            if d.stage == "won":
                won += 1
                month = d.close_date.replace(day=1)
                revenue_by_month[month] += d.value_cents
                deals_by_month[month] += 1
            else:
                lost += 1
        elif previous_start <= d.close_date < window_start:
            if d.stage == "won":
                won_before += 1
                revenue_before += d.value_cents
            else:
                lost_before += 1

    return Dashboard(
        today=today,
        open_deal_count=len(open_deals),
        late_deal_count=sum(1 for d in open_deals if rules.is_late(d.stage, d.close_date, today)),
        open_value=sum(t.value_cents for t in pipeline) // 100,
        expected_revenue=sum(t.expected_cents for t in pipeline) / 100,
        revenue_won=sum(revenue_by_month.values()) // 100,
        revenue_won_previous=revenue_before // 100,
        deals_won=won,
        deals_won_previous=won_before,
        win_rate=_win_rate(won, lost),
        win_rate_previous=_win_rate(won_before, lost_before),
        months=[
            MonthFigures(
                month=m, revenue_won=revenue_by_month[m] // 100, deals_won=deals_by_month[m]
            )
            for m in months
        ],
        funnel=[
            FunnelStepOut(stage=s.stage, count=s.count, value=s.value_cents // 100)
            for s in rules.funnel((d.furthest_stage, d.value_cents) for d in all_deals)
        ],
        pipeline=[
            StageFigures(
                stage=t.stage,
                count=t.count,
                usual_probability=rules.USUAL_PROBABILITY[t.stage],
                value=t.value_cents // 100,
                expected_revenue=t.expected_cents / 100,
            )
            for t in pipeline
        ],
        follow_ups=_follow_ups(conn, today),
        recent=recent_entries(conn, 6),
    )
