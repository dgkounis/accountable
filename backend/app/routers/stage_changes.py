"""Edit and delete stage-change entries (R5, concern 4).

Only the wording and the time can change. Editing or deleting an entry never changes the deal,
and editing one keeps `changed_by`, because it records who made the move (D2).
"""

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import Connection, delete, select, update

from backend.app.db import Conn, stage_changes
from backend.app.schemas import StageChangeOut, StageChangeUpdate

router = APIRouter(prefix="/api/stage-changes", tags=["stage changes"])


def _get_out(conn: Connection, stage_change_id: int) -> StageChangeOut:
    row = conn.execute(
        select(stage_changes).where(stage_changes.c.id == stage_change_id)
    ).one_or_none()
    if row is None:
        raise HTTPException(404, "Stage change not found")
    return StageChangeOut.model_validate(row._asdict())


@router.patch("/{stage_change_id}")
def update_stage_change(
    stage_change_id: int, body: StageChangeUpdate, conn: Conn
) -> StageChangeOut:
    _get_out(conn, stage_change_id)
    data = body.model_dump(exclude_unset=True)
    if data:
        conn.execute(
            update(stage_changes).where(stage_changes.c.id == stage_change_id).values(**data)
        )
    return _get_out(conn, stage_change_id)


@router.delete("/{stage_change_id}", status_code=204)
def delete_stage_change(stage_change_id: int, conn: Conn) -> Response:
    _get_out(conn, stage_change_id)
    conn.execute(delete(stage_changes).where(stage_changes.c.id == stage_change_id))
    return Response(status_code=204)
