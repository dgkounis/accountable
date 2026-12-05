"""Tables (D2), the UTC date-time type, the engine and the connection dependency."""

from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    TypeDecorator,
    create_engine,
    event,
    insert,
)
from sqlalchemy.engine import make_url

from backend.app import clock
from backend.app.rules import ACTIVITY_TYPES, FUNNEL_STAGES, STAGES, STATUSES


class UTCDateTime(TypeDecorator):
    """A timezone-aware date-time, always stored in UTC.

    SQLite has no time zone type, so values are converted to UTC on the way in
    and marked as UTC on the way out.
    """

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Date-times must have a time zone")
        value = value.astimezone(UTC)
        return value.replace(tzinfo=None) if dialect.name == "sqlite" else value

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


metadata = MetaData(
    naming_convention={
        "ix": "ix_%(table_name)s_%(column_0_N_name)s",
        "uq": "uq_%(table_name)s_%(column_0_N_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "pk": "pk_%(table_name)s",
    }
)


def _timestamps() -> list[Column]:
    return [
        Column("created_at", UTCDateTime(), nullable=False, default=lambda: clock.now()),
        Column(
            "updated_at",
            UTCDateTime(),
            nullable=False,
            default=lambda: clock.now(),
            onupdate=lambda: clock.now(),
        ),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500)),
    Column("industry", String(200)),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(100)),
    Column("job_title", String(200)),
    Column("status", String(20), nullable=False, default="lead"),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    *_timestamps(),
    CheckConstraint(_in("status", STATUSES), name="status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("stage", String(20), nullable=False),
    Column("furthest_stage", String(20), nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, default=0),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    *_timestamps(),
    CheckConstraint(_in("stage", STAGES), name="stage"),
    CheckConstraint(_in("furthest_stage", FUNNEL_STAGES), name="furthest_stage"),
    CheckConstraint("value_cents >= 0", name="value_cents"),
    CheckConstraint("probability >= 0 AND probability <= 100", name="probability"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", UTCDateTime(), nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    *_timestamps(),
    CheckConstraint(_in("type", ACTIVITY_TYPES), name="type"),
    CheckConstraint(
        "(contact_id IS NULL) <> (deal_id IS NULL)",
        name="one_parent",
    ),
    Index("ix_activities_follow_up_date_done", "follow_up_date", "done"),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("from_stage", String(20)),
    Column("to_stage", String(20), nullable=False),
    Column("description", Text, nullable=False),
    Column("changed_at", UTCDateTime(), nullable=False),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    CheckConstraint(f"from_stage IS NULL OR {_in('from_stage', STAGES)}", name="from_stage"),
    CheckConstraint(_in("to_stage", STAGES), name="to_stage"),
)

# Child tables first, so rows can be deleted in this order.
ALL_TABLES = (stage_changes, activities, deals, contacts, organizations)


def create_db_engine(url: str) -> Engine:
    """Create the engine. For SQLite, make the folder and turn on foreign keys."""
    parsed = make_url(url)
    is_sqlite = parsed.get_backend_name() == "sqlite"
    if is_sqlite and parsed.database and parsed.database != ":memory:":
        Path(parsed.database).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url, connect_args={"timeout": 15} if is_sqlite else {})
    if is_sqlite:

        @event.listens_for(engine, "connect")
        def _sqlite_on_connect(dbapi_conn, _record):
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys = ON")
            cursor.close()

    return engine


def get_conn(request: Request) -> Iterator[Connection]:
    """FastAPI dependency: one connection and transaction for each request.

    The transaction commits when the handler returns, or rolls back if it raises.
    """
    engine: Engine = request.app.state.engine
    with engine.begin() as conn:
        yield conn


# scope="function" commits before the response is sent, so a request made straight
# after a save always sees it.
Conn = Annotated[Connection, Depends(get_conn, scope="function")]


def insert_row(conn: Connection, table: Table, **values: object) -> int:
    """Insert one row and return its new id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()


def utc(value: datetime) -> datetime:
    """Mark a naive date-time as UTC, or convert an aware one to UTC."""
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / "migrations"


def upgrade_database(engine: Engine) -> None:
    """Bring the database up to date (alembic upgrade head)."""
    from alembic import command
    from alembic.config import Config

    cfg = Config()
    cfg.set_main_option("script_location", str(MIGRATIONS_DIR))
    with engine.begin() as conn:
        cfg.attributes["connection"] = conn
        command.upgrade(cfg, "head")
