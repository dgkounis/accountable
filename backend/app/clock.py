"""Today's date and the current time in one place, so tests can fix them.

Tests replace `today` and `now` with monkeypatch; every other module calls
`clock.today()` and `clock.now()` through this module.
"""

from datetime import UTC, date, datetime


def now() -> datetime:
    """The current time, in UTC."""
    return datetime.now(UTC)


def today() -> date:
    """Today's date on the computer the app runs on (spec concern 10)."""
    return date.today()
