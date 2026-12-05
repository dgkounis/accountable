"""GET /api/meta: stages, contact statuses and activity types."""

from fastapi import APIRouter

from backend.app import clock, rules
from backend.app.schemas import Choice, Meta, StageInfo

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/meta")
def get_meta() -> Meta:
    return Meta(
        today=clock.today(),
        stages=[
            StageInfo(
                key=s,
                label=rules.STAGE_LABELS[s],
                probability=rules.USUAL_PROBABILITY[s],
                open=rules.is_open(s),
            )
            for s in rules.STAGES
        ],
        statuses=[Choice(key=s, label=rules.STATUS_LABELS[s]) for s in rules.STATUSES],
        activity_types=[
            Choice(key=t, label=rules.ACTIVITY_TYPE_LABELS[t]) for t in rules.ACTIVITY_TYPES
        ],
    )
