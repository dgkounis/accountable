"""Request and response models, with the validation in R1 to R4.

Money goes in and out as whole US dollars (stored as cents). Date-times go in and out
as ISO 8601 with a UTC offset.
"""

import re
from datetime import date
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from backend.app.rules import FunnelStage, Stage

Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

NAME_MAX = 200
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_VALUE = 1_000_000_000


def _optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


def _required_name(value: str | None) -> str:
    value = (value or "").strip()
    if not value:
        raise ValueError("Enter a name")
    if len(value) > NAME_MAX:
        raise ValueError(f"Use {NAME_MAX} characters or fewer")
    return value


def _required_text(value: str | None) -> str:
    value = (value or "").strip()
    if not value:
        raise ValueError("Enter a description")
    return value


def is_valid_website(value: str) -> bool:
    if any(ch.isspace() for ch in value):
        return False
    try:
        parts = urlsplit(value)
    except ValueError:
        return False
    host = parts.hostname or ""
    return (
        parts.scheme in ("http", "https")
        and "." in host
        and not host.startswith(".")
        and not host.endswith(".")
    )


def _website(value: str | None) -> str | None:
    value = _optional_text(value)
    if value is not None and not is_valid_website(value):
        raise ValueError("Enter a web address starting with http:// or https://")
    return value


def _email(value: str | None) -> str | None:
    value = _optional_text(value)
    if value is not None and not EMAIL_PATTERN.match(value):
        raise ValueError("Enter a valid email address")
    return value


def _not_null(message: str):
    def check(value):
        if value is None:
            raise ValueError(message)
        return value

    return check


Name = Annotated[str | None, AfterValidator(_required_name)]
OptionalText = Annotated[str | None, AfterValidator(_optional_text)]
Website = Annotated[str | None, AfterValidator(_website)]
Email = Annotated[str | None, AfterValidator(_email)]
Description = Annotated[str | None, AfterValidator(_required_text)]
Dollars = Annotated[int, Field(ge=0, le=MAX_VALUE)]
Probability = Annotated[int, Field(ge=0, le=100)]


# Who did something comes from the sign-in token, never from the request (R26).
AUTHOR_FIELDS = frozenset({"created_by", "updated_by", "changed_by", "by"})


class InModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="before")
    @classmethod
    def _ignore_authors(cls, data):
        if isinstance(data, dict):
            return {k: v for k, v in data.items() if k not in AUTHOR_FIELDS}
        return data


class Ref(BaseModel):
    id: int
    name: str


class UserRef(BaseModel):
    id: str
    name: str


class Authors(BaseModel):
    created_by: UserRef
    updated_by: UserRef


class Me(BaseModel):
    id: str
    name: str
    email: str | None


# Organizations (R1)


class OrganizationCreate(InModel):
    name: Name
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationUpdate(InModel):
    name: Name = None
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: int
    created_at: AwareDatetime
    updated_at: AwareDatetime


class OrganizationDeleteImpact(BaseModel):
    contacts: int
    deals: int


# Contacts (R2)


class ContactCreate(InModel):
    name: Name
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactUpdate(InModel):
    name: Name = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Annotated[Status | None, AfterValidator(_not_null("Choose a status"))] = None


class ContactOut(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: Status
    organization_id: int | None
    organization_name: str | None
    created_at: AwareDatetime
    updated_at: AwareDatetime


class ContactDeleteImpact(BaseModel):
    activities: int
    deals: int


# Deals (R3)


class DealCreate(InModel):
    name: Name
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage
    value: Dollars
    probability: Probability | None = None
    close_date: date | None = None


class DealUpdate(InModel):
    name: Name = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Annotated[Stage | None, AfterValidator(_not_null("Choose a stage"))] = None
    value: Annotated[Dollars | None, AfterValidator(_not_null("Enter a value"))] = None
    probability: Annotated[Probability | None, AfterValidator(_not_null("Enter a probability"))] = (
        None
    )
    close_date: date | None = None


class DealMove(InModel):
    stage: Stage
    index: Annotated[int, Field(ge=0)]


class DealOut(BaseModel):
    id: int
    name: str
    stage: Stage
    furthest_stage: FunnelStage
    value: int
    probability: int
    expected_revenue: float
    close_date: date | None
    is_late: bool
    position: int
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    created_at: AwareDatetime
    updated_at: AwareDatetime


class DealDeleteImpact(BaseModel):
    activities: int


class DealDetail(DealOut, Authors):
    pass


class OrganizationDetail(OrganizationOut, Authors):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ContactDetail(ContactOut, Authors):
    deals: list[DealOut]


# Activities (R4)


class ActivityCreate(InModel):
    type: ActivityType
    description: Description
    occurred_at: AwareDatetime | None = None
    follow_up_date: date | None = None
    done: bool = False
    contact_id: int | None = None
    deal_id: int | None = None


class ActivityUpdate(InModel):
    type: Annotated[ActivityType | None, AfterValidator(_not_null("Choose a type"))] = None
    description: Description = None
    occurred_at: Annotated[
        AwareDatetime | None, AfterValidator(_not_null("Enter a date and time"))
    ] = None
    follow_up_date: date | None = None
    done: Annotated[bool | None, AfterValidator(_not_null("Choose done or not done"))] = None


class ActivityOut(BaseModel):
    id: int
    type: ActivityType
    description: str
    occurred_at: AwareDatetime
    follow_up_date: date | None
    done: bool
    contact_id: int | None
    deal_id: int | None
    created_at: AwareDatetime
    updated_at: AwareDatetime


# Stage changes (R5): only the wording and the time can be edited


class StageChangeUpdate(InModel):
    description: Description = None
    changed_at: Annotated[
        AwareDatetime | None, AfterValidator(_not_null("Enter a date and time"))
    ] = None


class StageChangeOut(BaseModel):
    id: int
    deal_id: int
    from_stage: Stage | None
    to_stage: Stage
    description: str
    changed_at: AwareDatetime


# Timelines (R12)


class TimelineEntry(BaseModel):
    kind: Literal["activity", "stage_change"]
    id: int
    at: AwareDatetime
    by: UserRef
    description: str
    type: ActivityType | None = None
    follow_up_date: date | None = None
    done: bool | None = None
    from_stage: Stage | None = None
    to_stage: Stage | None = None
    contact: Ref | None = None
    deal: Ref | None = None


# Search (R29, D15)


class SearchOrganization(BaseModel):
    id: int
    name: str
    industry: str | None


class SearchContact(BaseModel):
    id: int
    name: str
    organization_name: str | None


class SearchDeal(BaseModel):
    id: int
    name: str
    stage: Stage
    organization_name: str | None


class SearchResults(BaseModel):
    organizations: list[SearchOrganization]
    contacts: list[SearchContact]
    deals: list[SearchDeal]


# Meta


class StageInfo(BaseModel):
    key: Stage
    label: str
    probability: int
    open: bool


class Choice(BaseModel):
    key: str
    label: str


class Meta(BaseModel):
    today: date
    stages: list[StageInfo]
    statuses: list[Choice]
    activity_types: list[Choice]


# Dashboard (R19)


class MonthFigures(BaseModel):
    month: date
    revenue_won: int
    deals_won: int


class FunnelStepOut(BaseModel):
    stage: FunnelStage
    count: int
    value: int


class StageFigures(BaseModel):
    stage: Stage
    count: int
    usual_probability: int
    value: int
    expected_revenue: float


class FollowUp(BaseModel):
    id: int
    type: ActivityType
    description: str
    follow_up_date: date
    contact: Ref | None
    deal: Ref | None


class FollowUps(BaseModel):
    overdue: list[FollowUp]
    coming_up: list[FollowUp]


class Dashboard(BaseModel):
    today: date
    open_deal_count: int
    late_deal_count: int
    open_value: int
    expected_revenue: float
    revenue_won: int
    revenue_won_previous: int
    deals_won: int
    deals_won_previous: int
    win_rate: float | None
    win_rate_previous: float | None
    months: list[MonthFigures]
    funnel: list[FunnelStepOut]
    pipeline: list[StageFigures]
    follow_ups: FollowUps
    recent: list[TimelineEntry]


def field_error(field: str, message: str):
    """A 422 error for one field of the request body, in FastAPI's usual shape."""
    from fastapi.exceptions import RequestValidationError

    return RequestValidationError(
        [{"type": "value_error", "loc": ("body", field), "msg": message, "input": None}]
    )
