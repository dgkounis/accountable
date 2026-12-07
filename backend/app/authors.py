"""Who added and last changed each record (R26, D2)."""

from sqlalchemy import Connection, Table, select

from backend.app.auth import User
from backend.app.db import users
from backend.app.schemas import UserRef


def added_by(user: User) -> dict[str, str]:
    """The author columns for a new row."""
    return {"created_by": user.id, "updated_by": user.id}


def changed_by(user: User) -> dict[str, str]:
    """The author column for an edit."""
    return {"updated_by": user.id}


def record_authors(conn: Connection, table: Table, row_id: int) -> dict[str, UserRef]:
    """`created_by` and `updated_by` for one row, each as `{id, name}`."""
    creator = users.alias("creator")
    changer = users.alias("changer")
    row = conn.execute(
        select(creator.c.id, creator.c.name, changer.c.id, changer.c.name)
        .select_from(table)
        .join(creator, table.c.created_by == creator.c.id)
        .join(changer, table.c.updated_by == changer.c.id)
        .where(table.c.id == row_id)
    ).one()
    return {
        "created_by": UserRef(id=row[0], name=row[1]),
        "updated_by": UserRef(id=row[2], name=row[3]),
    }
