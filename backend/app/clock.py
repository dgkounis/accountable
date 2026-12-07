"""Today's date and the current time in one place.

"Today" is the browser's local date, sent with each request as `X-Local-Date` (decision 10).
The middleware in main.py puts it in a context variable for the request; without one, today is
the server's date in UTC. Tests replace `server_today` and `now` with monkeypatch; every other
module calls `clock.today()` and `clock.now()` through this module.
"""

from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import UTC, date, datetime

_local_date: ContextVar[date | None] = ContextVar("local_date", default=None)


def now() -> datetime:
    """The current time, in UTC."""
    return datetime.now(UTC)


def server_today() -> date:
    """Today's date in UTC on the computer the app runs on."""
    return now().date()


def today() -> date:
    """The request's local date, or the server's date in UTC when it didn't send one."""
    return _local_date.get() or server_today()


@contextmanager
def local_date(value: date) -> Generator[None]:
    """Use `value` as today until the block ends."""
    token = _local_date.set(value)
    try:
        yield
    finally:
        _local_date.reset(token)
