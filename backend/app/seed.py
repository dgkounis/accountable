"""Sample data (D10).

Built with a fixed random seed, so it's the same every time, and with dates relative to
today, so it never looks out of date.

Every sample record, activity and stage change is by the "Sample data" user (decision 14).

`python -m backend.app.seed` brings the database up to date, then empties every table
(except Alembic's version table and the users) and refills it, in one transaction. It doesn't
delete the database file, because Windows won't delete a file the running app has open (R21).
Against Postgres it refuses unless given --confirm-postgres (decision 15).
"""

import argparse
import random
import sys
from datetime import date, datetime, timedelta

from sqlalchemy import Connection, delete, func, insert, select
from sqlalchemy.engine import make_url

from backend.app import clock, config, rules
from backend.app.db import (
    ALL_TABLES,
    SAMPLE_DATA_USER_ID,
    SAMPLE_DATA_USER_NAME,
    activities,
    contacts,
    create_db_engine,
    deals,
    insert_row,
    organizations,
    stage_changes,
    upgrade_database,
    users,
)

BY_SAMPLE_DATA = {"created_by": SAMPLE_DATA_USER_ID, "updated_by": SAMPLE_DATA_USER_ID}

RANDOM_SEED = 20261203

# name, industry, website, notes
ORGANIZATIONS = [
    (
        "Saltmarsh Hotels",
        "Hospitality",
        "https://saltmarsh-hotels.example",
        "Group of 9 coastal hotels. Reviews suppliers each January.",
    ),
    (
        "Corvid Financial",
        "Financial services",
        "https://corvidfinancial.example",
        "Regional wealth manager. Strict security review for every new tool.",
    ),
    ("Pennant Foods", "Food and beverage", "https://pennantfoods.example", None),
    (
        "Tidewater Energy",
        "Energy",
        "https://tidewaterenergy.example",
        "Utility serving three counties. Long buying cycles.",
    ),
    (
        "Westbrook College",
        "Education",
        "https://westbrook.example",
        "Budget year starts in September.",
    ),
    ("Quillfeather Insurance", "Insurance", "https://quillfeather.example", None),
    (
        "Halvorsen Freight",
        "Logistics",
        "https://halvorsenfreight.example",
        "Fleet of 140 trucks and two warehouses.",
    ),
    (
        "Arbor Dental Group",
        "Healthcare",
        "https://arbordental.example",
        "Six practices, growing fast.",
    ),
    (
        "Ironleaf Manufacturing",
        "Manufacturing",
        "https://ironleaf.example",
        "Our largest customer by revenue.",
    ),
    ("Kestrel Media", "Media", "https://kestrelmedia.example", None),
    (
        "Bramble Health",
        "Healthcare",
        "https://bramblehealth.example",
        "Private clinic network. Data must stay in the US.",
    ),
    (
        "Lumen Retail Co.",
        "Retail",
        "https://lumenretail.example",
        "Forty stores and an online shop.",
    ),
    ("Northgate Legal", "Legal services", "https://northgatelegal.example", None),
    (
        "Copperline Construction",
        "Construction",
        "https://copperline.example",
        "Commercial builder. Busy season is spring to autumn.",
    ),
    (
        "Harbor Lane Charities",
        "Nonprofit",
        "https://harborlane.example",
        "Small team, very price sensitive.",
    ),
]

# name, job title, organization (None for no organization), status
CONTACTS = [
    ("Marta Ellison", "Head of Guest Experience", "Saltmarsh Hotels", "customer"),
    ("Owen Fairley", "IT Manager", "Saltmarsh Hotels", "qualified"),
    ("Lucia Romero", "Revenue Manager", "Saltmarsh Hotels", "lead"),
    ("Dev Patel", "Operations Director", "Saltmarsh Hotels", "lead"),
    ("Daniel Okafor", "Chief Risk Officer", "Corvid Financial", "customer"),
    ("Mei Tanaka", "Head of Data", "Corvid Financial", "qualified"),
    ("Samuel Adeyemi", "Finance Director", "Corvid Financial", "customer"),
    ("Ingrid Holm", "Compliance Lead", "Corvid Financial", "lead"),
    ("Carlos Mendes", "Systems Architect", "Corvid Financial", "qualified"),
    ("Leo Brandt", "Operations Manager", "Pennant Foods", "qualified"),
    ("Fatima Zahra", "Supply Chain Lead", "Pennant Foods", "lead"),
    ("Niamh Byrne", "Store Systems Manager", "Pennant Foods", "lead"),
    ("Sana Qureshi", "Head of Operations", "Tidewater Energy", "customer"),
    ("Erik Lindqvist", "Network Engineer", "Tidewater Energy", "qualified"),
    ("Yasmin Haddad", "Procurement Manager", "Tidewater Energy", "lead"),
    ("Hannah Moreau", "Registrar", "Westbrook College", "qualified"),
    ("Priya Shah", "Director of Admissions", "Westbrook College", "customer"),
    ("Thomas Greene", "IT Director", "Westbrook College", "customer"),
    ("Aisha Bello", "Alumni Relations Officer", "Westbrook College", "lead"),
    ("Rafael Duarte", "Claims Director", "Quillfeather Insurance", "customer"),
    ("Hiroshi Sato", "Head of IT", "Quillfeather Insurance", "qualified"),
    ("Beatriz Costa", "Underwriting Lead", "Quillfeather Insurance", "lead"),
    ("Tomas Berg", "Fleet Manager", "Halvorsen Freight", "customer"),
    ("Ngozi Okoye", "Warehouse Director", "Halvorsen Freight", "qualified"),
    ("Mateo Silva", "Logistics Analyst", "Halvorsen Freight", "lead"),
    ("Anika Kaur", "Operations Director", "Halvorsen Freight", "customer"),
    ("Grace Lin", "Practice Manager", "Arbor Dental Group", "qualified"),
    ("Jamal Wright", "Finance Manager", "Arbor Dental Group", "lead"),
    ("Kwame Mensah", "Plant Director", "Ironleaf Manufacturing", "customer"),
    ("Olga Petrova", "Quality Manager", "Ironleaf Manufacturing", "customer"),
    ("Ben Carter", "ERP Lead", "Ironleaf Manufacturing", "qualified"),
    ("Rina Shapiro", "Purchasing Manager", "Ironleaf Manufacturing", "lead"),
    ("Luis Ortega", "Maintenance Supervisor", "Ironleaf Manufacturing", "lead"),
    ("Chloe Dubois", "Head of Digital", "Kestrel Media", "customer"),
    ("Arjun Mehta", "Ad Operations Lead", "Kestrel Media", "qualified"),
    ("Sofia Russo", "Content Director", "Kestrel Media", "lead"),
    ("Amara Nwosu", "Chief Digital Officer", "Bramble Health", "customer"),
    ("David Kim", "Clinical Systems Lead", "Bramble Health", "qualified"),
    ("Elena Popescu", "Patient Services Manager", "Bramble Health", "customer"),
    ("Marcus Reid", "Procurement Officer", "Bramble Health", "lead"),
    ("Jonas Weber", "Head of E-commerce", "Lumen Retail Co.", "qualified"),
    ("Zara Ahmed", "Store Operations Manager", "Lumen Retail Co.", "customer"),
    ("Patrick Doyle", "Loyalty Program Manager", "Lumen Retail Co.", "lead"),
    ("Helen Marsh", "Practice Director", "Northgate Legal", "customer"),
    ("Kofi Asante", "IT Manager", "Northgate Legal", "lead"),
    ("Ray Delgado", "Safety Manager", "Copperline Construction", "customer"),
    ("Nadia Ivanova", "Project Controls Lead", "Copperline Construction", "qualified"),
    ("Ruth Abernathy", "Development Director", "Harbor Lane Charities", "customer"),
    ("Kwabena Owusu", "Independent consultant", None, "lead"),
    ("Lily Chen", "Freelance project manager", None, "lead"),
]

# name, main contact, stage, value in dollars, close date as days from today,
# stages passed through before the current one (after "new")
DEALS = [
    # Open deals, in column order (top first)
    ("Booking engine upgrade", "Marta Ellison", "new", 18_000, 85, []),
    ("Data platform migration", "Daniel Okafor", "new", 42_000, 118, []),
    ("Kiosk software trial", "Leo Brandt", "new", 9_500, 57, []),
    ("Network monitoring rollout", "Sana Qureshi", "new", 65_000, 102, []),
    ("Reporting workshop", "Hannah Moreau", "new", 24_000, 71, []),
    ("Claims automation pilot", "Rafael Duarte", "qualified", 36_000, 50, []),
    ("Warehouse analytics", "Tomas Berg", "qualified", 88_000, 64, []),
    ("Staff scheduling app", "Grace Lin", "qualified", 15_000, -13, []),
    ("Supplier portal", "Kwame Mensah", "qualified", 52_000, 43, []),
    ("Student CRM setup", "Priya Shah", "qualified", 120_000, 110, []),
    ("Ad performance dashboard", "Chloe Dubois", "qualified", 28_000, 15, []),
    ("Patient portal redesign", "Amara Nwosu", "proposal", 74_000, 19, ["qualified"]),
    ("POS integration", "Jonas Weber", "proposal", 46_000, -6, ["qualified"]),
    ("Fleet tracking rollout", "Tomas Berg", "proposal", 130_000, 36, ["qualified"]),
    ("Menu planning tool", "Leo Brandt", "proposal", 22_000, 8, ["qualified"]),
    ("Energy usage dashboard", "Sana Qureshi", "proposal", 58_000, 48, []),
    (
        "Compliance reporting suite",
        "Daniel Okafor",
        "negotiation",
        96_000,
        12,
        ["qualified", "proposal"],
    ),
    ("Guest wifi analytics", "Marta Ellison", "negotiation", 41_000, -3, ["qualified", "proposal"]),
    ("ERP connector build", "Kwame Mensah", "negotiation", 150_000, 28, ["qualified", "proposal"]),
    ("Loyalty app refresh", "Jonas Weber", "negotiation", 33_000, -15, ["proposal"]),
    # Won
    (
        "Intranet refresh",
        "Rafael Duarte",
        "won",
        24_000,
        -2,
        ["qualified", "proposal", "negotiation"],
    ),
    (
        "Quality tracking system",
        "Kwame Mensah",
        "won",
        85_000,
        -23,
        ["qualified", "proposal", "negotiation"],
    ),
    (
        "Telehealth scheduling",
        "Amara Nwosu",
        "won",
        62_000,
        -50,
        ["qualified", "proposal", "negotiation"],
    ),
    (
        "Smart meter analytics",
        "Sana Qureshi",
        "won",
        140_000,
        -64,
        ["qualified", "proposal", "negotiation"],
    ),
    ("Content archive migration", "Chloe Dubois", "won", 50_000, -76, ["qualified", "proposal"]),
    ("Donor database cleanup", "Ruth Abernathy", "won", 8_000, -100, ["proposal"]),
    (
        "Site safety app",
        "Ray Delgado",
        "won",
        45_000,
        -128,
        ["qualified", "proposal", "negotiation"],
    ),
    (
        "Contract management system",
        "Helen Marsh",
        "won",
        72_000,
        -150,
        ["qualified", "proposal", "negotiation"],
    ),
    ("Course catalog site", "Thomas Greene", "won", 31_000, -180, ["qualified", "proposal"]),
    (
        "Payments reconciliation",
        "Samuel Adeyemi",
        "won",
        54_000,
        -205,
        ["qualified", "proposal", "negotiation"],
    ),
    (
        "Lab results portal",
        "Elena Popescu",
        "won",
        96_000,
        -265,
        ["qualified", "proposal", "negotiation"],
    ),
    ("Shift planning tool", "Marta Ellison", "won", 12_000, -290, ["qualified", "proposal"]),
    (
        "Route optimization pilot",
        "Anika Kaur",
        "won",
        38_000,
        -320,
        ["qualified", "proposal", "negotiation"],
    ),
    (
        "Store inventory sync",
        "Zara Ahmed",
        "won",
        28_000,
        -400,
        ["qualified", "proposal", "negotiation"],
    ),
    (
        "Claims portal refresh",
        "Rafael Duarte",
        "won",
        60_000,
        -470,
        ["qualified", "proposal", "negotiation"],
    ),
    # Lost
    ("Alumni portal", "Priya Shah", "lost", 25_000, -28, ["qualified", "proposal"]),
    (
        "Inventory forecasting",
        "Leo Brandt",
        "lost",
        80_000,
        -42,
        ["qualified", "proposal", "negotiation"],
    ),
    ("Video asset library", "Arjun Mehta", "lost", 34_000, -140, ["qualified"]),
    ("Patient intake kiosk", "Jamal Wright", "lost", 19_000, -230, ["qualified", "proposal"]),
    (
        "Project costing tool",
        "Nadia Ivanova",
        "lost",
        47_000,
        -300,
        ["qualified", "proposal", "negotiation"],
    ),
    ("Case tracking upgrade", "Kofi Asante", "lost", 22_000, -380, ["qualified"]),
]

# Stage changes that happened recently, so the dashboard's recent activity looks alive:
# deal name -> hours ago for its latest stage change
RECENT_STAGE_CHANGES = {
    "Compliance reporting suite": 2,
    "Ad performance dashboard": 26,
    "Menu planning tool": 74,
}

# type, description, "contact" or "deal", record name, follow-up date as days from today, done
FOLLOW_UPS = [
    # Overdue
    ("email", "Share case study", "contact", "Chloe Dubois", -9, False),
    ("call", "Chase signed order form", "deal", "Guest wifi analytics", -7, False),
    ("call", "Confirm workshop dates", "contact", "Hannah Moreau", -5, False),
    ("email", "Send revised pricing", "deal", "POS integration", -3, False),
    ("call", "Check budget sign-off with finance", "contact", "Grace Lin", -2, False),
    ("note", "Prepare renewal options", "deal", "Loyalty app refresh", -1, False),
    # Coming up
    ("call", "Walk through the proposal", "deal", "Patient portal redesign", 0, False),
    ("email", "Send security questionnaire", "deal", "Compliance reporting suite", 1, False),
    ("call", "Intro call with IT lead", "contact", "Rafael Duarte", 4, False),
    ("note", "Draft statement of work", "deal", "ERP connector build", 5, False),
    ("email", "Follow up on demo", "contact", "Sana Qureshi", 6, False),
    ("call", "Agree pilot scope", "deal", "Claims automation pilot", 7, False),
    # Further out
    ("call", "Quarterly check-in", "contact", "Kwame Mensah", 14, False),
    ("email", "Send renewal reminder", "contact", "Helen Marsh", 21, False),
    ("note", "Review rollout plan before kickoff", "deal", "Fleet tracking rollout", 30, False),
    # Done
    ("email", "Send onboarding pack", "contact", "Olga Petrova", -20, True),
    ("call", "Book training sessions", "deal", "Intranet refresh", -6, True),
    ("email", "Send updated quote", "deal", "Warehouse analytics", -12, True),
    ("call", "Check references with existing customer", "deal", "Supplier portal", -9, True),
    ("note", "Prepare demo environment", "deal", "Energy usage dashboard", -4, True),
    ("call", "Confirm decision makers", "contact", "Ben Carter", -15, True),
    ("email", "Share implementation timeline", "deal", "Fleet tracking rollout", -8, True),
    ("call", "Follow up on pilot results", "contact", "Erik Lindqvist", -25, True),
]

# type, description, "contact" or "deal", record name, hours ago
RECENT_ACTIVITIES = [
    ("call", "Talked through rollout timeline", "deal", "Fleet tracking rollout", 3),
    ("email", "Sent proposal, second version", "deal", "Patient portal redesign", 5),
    ("note", "Budget confirmed for Q1", "contact", "Kwame Mensah", 23),
    ("call", "Demo with the operations team", "deal", "Energy usage dashboard", 28),
    ("email", "Shared pricing options", "contact", "Rafael Duarte", 50),
    ("note", "Prefers monthly billing", "deal", "Data platform migration", 75),
]

DESCRIPTIONS = {
    "note": [
        "Budget approved for next quarter",
        "Decision expected after the board meeting",
        "Wants references from a similar company",
        "Security review needed before signing",
        "Current supplier contract ends in March",
        "Asked for a phased rollout",
        "Legal team is reviewing the terms",
        "Interested in the reporting add-on",
        "Needs sign-off from the finance director",
        "Comparing us with two other suppliers",
        "Prefers to start with a small pilot",
        "Main pain point is manual spreadsheets",
        "Team of about 30 people would use it",
        "Happy with support so far",
        "Wants a fixed price rather than day rates",
        "Asked about hosting data in the US",
    ],
    "call": [
        "Discovery call about current tools",
        "Walked through pricing options",
        "Demo for the operations team",
        "Check-in on rollout progress",
        "Talked through the implementation plan",
        "Answered questions about data migration",
        "Agreed next steps for the pilot",
        "Introductory call",
        "Reviewed support and training options",
        "Discussed timing for the next phase",
        "Call with IT about single sign-on",
        "Went through the draft contract",
    ],
    "email": [
        "Sent product overview",
        "Sent case study from a similar customer",
        "Sent the proposal",
        "Followed up after the demo",
        "Sent the contract for review",
        "Shared the onboarding checklist",
        "Sent meeting notes and next steps",
        "Answered the security questionnaire",
        "Sent a revised quote",
        "Shared customer references",
        "Sent invoice and welcome note",
        "Shared the training schedule",
    ],
}

TOTAL_ACTIVITIES = 120


def _email(name: str, website: str | None) -> str | None:
    if not website:
        return None
    domain = website.split("//", 1)[1]
    first, last = name.lower().split(" ", 1)
    return f"{first}.{last.replace(' ', '')}@{domain}"


def seed(conn: Connection, today: date | None = None, now: datetime | None = None) -> None:
    """Insert the sample data into empty tables."""
    ensure_sample_data_user(conn)
    sample = _SampleData(conn, today or clock.today(), now or clock.now())
    sample.add_organizations()
    sample.add_contacts()
    sample.add_deals()
    sample.add_activities()


def _closed_deal_positions() -> dict[str, int]:
    """Won and Lost columns: most recently closed at the top."""
    positions: dict[str, int] = {}
    for closed_stage in rules.CLOSED_STAGES:
        in_stage = sorted(
            (d for d in DEALS if d[2] == closed_stage), key=lambda d: d[4], reverse=True
        )
        positions.update({d[0]: i for i, d in enumerate(in_stage)})
    return positions


def _furthest_stage(path: list[str]) -> str | None:
    furthest = None
    for stage in path:
        furthest = rules.advance_furthest_stage(furthest, stage)
    return furthest


class _SampleData:
    """Inserts the sample data step by step. Each step uses the ids the earlier steps saved.

    Every step draws from one random generator in a fixed order, so the data is the same
    every time: keep the order of the random calls when changing a step.
    """

    def __init__(self, conn: Connection, today: date, now: datetime) -> None:
        self.conn = conn
        self.today = today
        self.now = now
        self.rng = random.Random(RANDOM_SEED)
        self.org_ids: dict[str, int] = {}
        self.org_websites: dict[str, str] = {}
        self.contact_ids: dict[str, int] = {}
        self.contact_org: dict[str, str | None] = {}
        self.contact_created: dict[str, datetime] = {}
        self.deal_ids: dict[str, int] = {}
        self.deal_window: dict[str, tuple[datetime, datetime]] = {}
        self.activity_rows: list[dict] = []

    def ago(self, days: float = 0, hours: float = 0) -> datetime:
        return self.now - timedelta(days=days, hours=hours)

    def add_organizations(self) -> None:
        for name, industry, website, notes in ORGANIZATIONS:
            created = self.ago(days=self.rng.randint(420, 700))
            self.org_ids[name] = insert_row(
                self.conn,
                organizations,
                name=name,
                industry=industry,
                website=website,
                notes=notes,
                created_at=created,
                updated_at=created,
                **BY_SAMPLE_DATA,
            )
            self.org_websites[name] = website

    def add_contacts(self) -> None:
        for i, (name, job_title, org, status) in enumerate(CONTACTS):
            created = self.ago(days=self.rng.randint(200, 480))
            email = (
                _email(name, self.org_websites.get(org))
                if org
                else f"{name.lower().replace(' ', '.')}@mail.example"
            )
            self.contact_ids[name] = insert_row(
                self.conn,
                contacts,
                name=name,
                email=email,
                phone=f"+1 555 01{i:02d}",
                job_title=job_title,
                status=status,
                organization_id=self.org_ids[org] if org else None,
                created_at=created,
                updated_at=created,
                **BY_SAMPLE_DATA,
            )
            self.contact_org[name] = org
            self.contact_created[name] = created

    def add_deals(self) -> None:
        """Each deal with its stage history, ending at its current stage."""
        open_positions: dict[str, int] = {}
        closed_positions = _closed_deal_positions()
        for name, contact, stage, value, close_offset, passed in DEALS:
            path = ["new", *passed, stage] if stage != "new" else ["new"]
            times = self._stage_times(name, stage, close_offset, len(path))
            if rules.is_open(stage):
                position = open_positions.get(stage, 0)
                open_positions[stage] = position + 1
            else:
                position = closed_positions[name]
            org = self.contact_org[contact]
            deal_id = insert_row(
                self.conn,
                deals,
                name=name,
                stage=stage,
                furthest_stage=_furthest_stage(path),
                value_cents=value * 100,
                probability=rules.USUAL_PROBABILITY[stage],
                close_date=self.today + timedelta(days=close_offset),
                position=position,
                organization_id=self.org_ids[org] if org else None,
                contact_id=self.contact_ids[contact],
                created_at=times[0],
                updated_at=times[-1],
                **BY_SAMPLE_DATA,
            )
            self.deal_ids[name] = deal_id
            activity_end = times[-1] if not rules.is_open(stage) else self.ago(hours=6)
            self.deal_window[name] = (times[0], activity_end)
            self._add_stage_history(deal_id, path, times)

    def _stage_times(self, name: str, stage: str, close_offset: int, steps: int) -> list[datetime]:
        """When the deal was created and reached each later stage on its path."""
        if rules.is_open(stage):
            created = self.ago(days=self.rng.randint(25, 140), hours=self.rng.uniform(0, 8))
            recent = RECENT_STAGE_CHANGES.get(name, self.rng.uniform(80, 24 * 12))
            end = self.ago(hours=recent)
        else:
            end = min(self.ago(days=-close_offset, hours=self.rng.uniform(1, 6)), self.ago(hours=1))
            created = end - timedelta(days=self.rng.randint(30, 110), hours=self.rng.uniform(0, 8))
        times = [created]
        for _ in range(steps - 1):
            times.append(times[-1] + (end - times[-1]) * self.rng.uniform(0.35, 0.65))
        if steps > 1:
            times[-1] = end
        return times

    def _add_stage_history(self, deal_id: int, path: list[str], times: list[datetime]) -> None:
        previous = None
        for stage, at in zip(path, times, strict=True):
            self.conn.execute(
                insert(stage_changes).values(
                    deal_id=deal_id,
                    from_stage=previous,
                    to_stage=stage,
                    description=rules.stage_change_description(previous, stage),
                    changed_at=at,
                    changed_by=SAMPLE_DATA_USER_ID,
                )
            )
            previous = stage

    def add_activities(self) -> None:
        """The follow-ups and recent activities listed above, then random ones up to the total."""
        for type_, description, kind, record, due_offset, done in FOLLOW_UPS:
            due = self.today + timedelta(days=due_offset)
            logged_days_before = self.rng.randint(3, 12)
            occurred = min(
                self.ago(
                    days=max(logged_days_before - due_offset, 1), hours=self.rng.uniform(0, 6)
                ),
                self.ago(hours=7),
            )
            self._add_activity(kind, record, type_, description, occurred, due, done)

        for type_, description, kind, record, hours in RECENT_ACTIVITIES:
            self._add_activity(kind, record, type_, description, self.ago(hours=hours))

        records = [("deal", d[0]) for d in DEALS] + [("contact", c[0]) for c in CONTACTS]
        while len(self.activity_rows) < TOTAL_ACTIVITIES:
            kind, record = self.rng.choice(records)
            start, end = self._activity_window(kind, record)
            start = max(start, self.ago(days=183))
            if end <= start:
                continue
            type_ = self.rng.choice(rules.ACTIVITY_TYPES)
            occurred = start + (end - start) * self.rng.random()
            self._add_activity(kind, record, type_, self.rng.choice(DESCRIPTIONS[type_]), occurred)

        self.conn.execute(insert(activities), self.activity_rows)

    def _activity_window(self, kind: str, record: str) -> tuple[datetime, datetime]:
        """The time span in which a random activity on this record can fall."""
        if kind == "deal":
            return self.deal_window[record]
        return self.contact_created[record], self.ago(hours=6)

    def _add_activity(
        self,
        kind: str,
        record: str,
        type_: str,
        description: str,
        occurred_at: datetime,
        follow_up: date | None = None,
        done: bool = False,
    ) -> None:
        self.activity_rows.append(
            {
                "type": type_,
                "description": description,
                "occurred_at": occurred_at,
                "follow_up_date": follow_up,
                "done": done,
                "contact_id": self.contact_ids[record] if kind == "contact" else None,
                "deal_id": self.deal_ids[record] if kind == "deal" else None,
                "created_at": occurred_at,
                "updated_at": occurred_at,
                **BY_SAMPLE_DATA,
            }
        )


def is_empty(conn: Connection) -> bool:
    return all(
        conn.execute(select(func.count()).select_from(t)).scalar_one() == 0 for t in ALL_TABLES
    )


def ensure_sample_data_user(conn: Connection) -> None:
    """Add the "Sample data" user if it isn't there."""
    found = conn.execute(select(users.c.id).where(users.c.id == SAMPLE_DATA_USER_ID)).first()
    if found is None:
        now = clock.now()
        conn.execute(
            insert(users).values(
                id=SAMPLE_DATA_USER_ID, name=SAMPLE_DATA_USER_NAME, created_at=now, updated_at=now
            )
        )


def reset(conn: Connection) -> None:
    """Empty every table but the users, and refill them with the sample data."""
    for table in ALL_TABLES:
        conn.execute(delete(table))
    seed(conn)


def refusal(url: str, confirmed: bool) -> str | None:
    """Why seeding this database is refused, or None. Postgres needs --confirm-postgres."""
    if not config.is_postgres(url) or confirmed:
        return None
    host = make_url(url).host or "the Postgres database"
    return (
        f"This would delete every record in the Postgres database at {host} and load the "
        "sample data. If that's what you want, run: npm run seed -- --confirm-postgres"
    )


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Reset the database to the sample data.")
    parser.add_argument(
        "--confirm-postgres",
        action="store_true",
        help="allow resetting a Postgres database, such as the team's on Supabase",
    )
    args = parser.parse_args(argv)
    url = config.database_url()
    reason = refusal(url, args.confirm_postgres)
    if reason:
        print(reason, file=sys.stderr)
        raise SystemExit(1)
    engine = create_db_engine(url)
    try:
        upgrade_database(engine)
        with engine.begin() as conn:
            reset(conn)
    finally:
        engine.dispose()
    where = engine.url.database if engine.url.get_backend_name() == "sqlite" else engine.url.host
    print(f"Sample data loaded into {where}")


if __name__ == "__main__":
    main()
