"""Business rules (R5a to R12), with no web or database code, so they can be tested directly."""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
OpenStage = Literal["new", "qualified", "proposal", "negotiation"]
# The funnel's steps, in order. Lost is not a step (spec concern 3).
FunnelStage = Literal["new", "qualified", "proposal", "negotiation", "won"]

STAGES: tuple[Stage, ...] = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES: tuple[OpenStage, ...] = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES: tuple[Stage, ...] = ("won", "lost")
FUNNEL_STAGES: tuple[FunnelStage, ...] = ("new", "qualified", "proposal", "negotiation", "won")

STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

# R6
USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 60,
    "won": 100,
    "lost": 0,
}

STATUSES = ("lead", "qualified", "customer")
STATUS_LABELS = {"lead": "Lead", "qualified": "Qualified", "customer": "Customer"}
ACTIVITY_TYPES = ("note", "call", "email")
ACTIVITY_TYPE_LABELS = {"note": "Note", "call": "Call", "email": "Email"}

# Follow-ups due today or within this many days are "coming up" (R10).
COMING_UP_DAYS = 7


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def stage_change_description(from_stage: str | None, to_stage: str) -> str:
    """The default wording of a stage-change entry (R5)."""
    if from_stage is None:
        return f"Created at {STAGE_LABELS[to_stage]}"
    return f"Moved from {STAGE_LABELS[from_stage]} to {STAGE_LABELS[to_stage]}"


def advance_furthest_stage(furthest_stage: str | None, stage: str) -> str:
    """The furthest stage reached after moving to `stage`. It never goes backwards (R5a).

    Won counts as the furthest of all. Lost is not a step, so a move to Lost keeps the
    furthest open stage reached before it.
    """
    current = furthest_stage or "new"
    if stage not in FUNNEL_STAGES:
        return current
    return stage if FUNNEL_STAGES.index(stage) > FUNNEL_STAGES.index(current) else current


@dataclass(frozen=True)
class StageOutcome:
    probability: int
    close_date: date | None
    furthest_stage: str


def apply_stage_change(
    *,
    to_stage: str,
    furthest_stage: str | None,
    probability: int,
    probability_set_by_hand: bool,
    close_date: date | None,
    close_date_set_by_hand: bool,
    today: date,
) -> StageOutcome:
    """What a deal's probability, close date and furthest stage become when its stage changes (R7).

    - The probability becomes the new stage's usual probability, unless the same save also
      changed it by hand (concern 9).
    - On a move to Won or Lost the close date becomes today, unless the same save also set
      a close date by hand.
    - On a move back to an open stage the close date is left as it was.
    """
    new_probability = probability if probability_set_by_hand else USUAL_PROBABILITY[to_stage]
    new_close_date = close_date
    if to_stage in CLOSED_STAGES and not (close_date_set_by_hand and close_date is not None):
        new_close_date = today
    return StageOutcome(
        probability=new_probability,
        close_date=new_close_date,
        furthest_stage=advance_furthest_stage(furthest_stage, to_stage),
    )


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """R8: open, with a close date before today. No close date is never late."""
    return is_open(stage) and close_date is not None and close_date < today


FollowUpGroup = Literal["overdue", "coming_up"]


def follow_up_group(follow_up_date: date | None, done: bool, today: date) -> FollowUpGroup | None:
    """R10: overdue if due before today, coming up if due today or within 7 days."""
    if follow_up_date is None or done:
        return None
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=COMING_UP_DAYS):
        return "coming_up"
    return None


def place_in_column(column_ids: list[int], deal_id: int, index: int) -> list[int]:
    """The column's deal ids, top first, after putting `deal_id` at `index`.

    The deal is taken out first if it's already in the column, and the index is clamped
    to the column's length. A deal's position is its place in the returned list.
    """
    ids = [i for i in column_ids if i != deal_id]
    index = max(0, min(index, len(ids)))
    ids.insert(index, deal_id)
    return ids


def remove_from_column(column_ids: list[int], deal_id: int) -> list[int]:
    return [i for i in column_ids if i != deal_id]


def expected_cents(value_cents: int, probability: int) -> float:
    """Value times probability, in cents (R9)."""
    return value_cents * probability / 100


@dataclass(frozen=True)
class StageTotals:
    stage: OpenStage
    count: int
    value_cents: int
    expected_cents: float


def pipeline_by_stage(deals: Iterable[tuple[str, int, int]]) -> list[StageTotals]:
    """Count, value and expected revenue for each open stage, from (stage, value_cents, probability)."""
    totals = {s: [0, 0, 0] for s in OPEN_STAGES}
    for stage, value_cents, probability in deals:
        if stage in totals:
            totals[stage][0] += 1
            totals[stage][1] += value_cents
            totals[stage][2] += value_cents * probability
    return [StageTotals(s, c, v, e / 100) for s, (c, v, e) in totals.items()]


@dataclass(frozen=True)
class FunnelStep:
    stage: FunnelStage
    count: int
    value_cents: int


def funnel(deals: Iterable[tuple[str, int]]) -> list[FunnelStep]:
    """Value reaching each stage from New to Won, from (furthest_stage, value_cents).

    Each deal counts in every stage up to the furthest stage it has reached (concern 3).
    """
    counts = [0] * len(FUNNEL_STAGES)
    values = [0] * len(FUNNEL_STAGES)
    for furthest, value_cents in deals:
        reached = FUNNEL_STAGES.index(furthest) if furthest in FUNNEL_STAGES else 0
        for i in range(reached + 1):
            counts[i] += 1
            values[i] += value_cents
    return [FunnelStep(s, counts[i], values[i]) for i, s in enumerate(FUNNEL_STAGES)]


def month_starts(today: date, months: int = 12) -> list[date]:
    """The first day of each of the last `months` months, oldest first, ending with this month."""
    year, month = today.year, today.month
    result = []
    for _ in range(months):
        result.append(date(year, month, 1))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(result))
