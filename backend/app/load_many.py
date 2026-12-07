"""Load many records through the running API, to try searching, sorting and paging at scale (plan risk 8).

With `npm run dev:offline` running, it signs in as the test user at the stand-in for Supabase
Auth (decision 16) and sends that token with every request (R21).

    uv run python -m backend.app.load_many            # 100 organizations, 1,000 contacts, 1,000 deals
    uv run python -m backend.app.load_many --count 200 --api http://127.0.0.1:8000

Records are added on top of whatever is there. `npm run seed` puts back the sample data.
"""

import argparse
import json
import random
import time
import urllib.request
from datetime import date, timedelta

FIRST = [
    "Ava",
    "Ben",
    "Chen",
    "Dara",
    "Elif",
    "Femi",
    "Gita",
    "Hugo",
    "Ines",
    "Jae",
    "Kofi",
    "Lena",
    "Mateo",
    "Nia",
    "Omar",
    "Pia",
    "Quinn",
    "Rosa",
    "Sven",
    "Tara",
    "Umar",
    "Vera",
    "Wen",
    "Yara",
    "Zane",
]
LAST = [
    "Abara",
    "Bauer",
    "Costa",
    "Dube",
    "Erikson",
    "Fujita",
    "Garcia",
    "Haddad",
    "Ivanova",
    "Jensen",
    "Kaur",
    "Lopez",
    "Moreau",
    "Nakamura",
    "Okafor",
    "Petrov",
    "Quist",
    "Rahman",
    "Silva",
    "Tanaka",
    "Usman",
    "Varga",
    "Wright",
    "Xu",
    "Young",
]
WORDS = [
    "Amber",
    "Birch",
    "Cobalt",
    "Delta",
    "Ember",
    "Fjord",
    "Granite",
    "Harbor",
    "Indigo",
    "Juniper",
    "Keystone",
    "Lumen",
    "Meridian",
    "Northgate",
    "Orchard",
    "Pinnacle",
    "Quarry",
    "Ridge",
    "Summit",
    "Tidal",
]
KINDS = [
    "Logistics",
    "Health",
    "Retail",
    "Capital",
    "Systems",
    "Foods",
    "Energy",
    "Labs",
    "Media",
    "Works",
]
INDUSTRIES = [
    "Logistics",
    "Healthcare",
    "Retail",
    "Financial services",
    "Manufacturing",
    "Education",
    "Hospitality",
    "Energy",
    "Media",
]
SERVICES = [
    "CRM rollout",
    "Data migration",
    "Analytics dashboard",
    "Portal redesign",
    "Support contract",
    "Security review",
    "Mobile app",
    "Integration build",
    "Training programme",
    "Cloud move",
]
# The test user the stand-in knows: TEST_USER in e2e/env.ts.
TEST_USER_EMAIL = "test.user@accountable.example"
TEST_USER_PASSWORD = "offline-test-password"  # made up: it signs in only at the stand-in

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
STATUSES = ["lead", "qualified", "customer"]


def _post_json(url: str, body: dict, headers: dict[str, str] | None = None) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", **(headers or {})},
        method="POST",
    )
    with urllib.request.urlopen(request) as response:
        return json.loads(response.read())


def sign_in(auth: str, email: str, password: str) -> str:
    """An access token from the stand-in for Supabase Auth."""
    session = _post_json(
        f"{auth}/auth/v1/token?grant_type=password", {"email": email, "password": password}
    )
    return session["access_token"]


class Api:
    def __init__(self, base: str, token: str) -> None:
        self.base = base
        self.headers = {"Authorization": f"Bearer {token}"}

    def post(self, path: str, body: dict) -> dict:
        return _post_json(f"{self.base}/api{path}", body, self.headers)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--count", type=int, default=1000, help="contacts and deals to add (organizations: a tenth)"
    )
    parser.add_argument(
        "--api", default="http://127.0.0.1:8000", help="where the app's backend is running"
    )
    parser.add_argument(
        "--auth",
        default="http://127.0.0.1:8001",
        help="where npm run dev:offline's stand-in for Supabase Auth is running",
    )
    args = parser.parse_args()
    api = Api(args.api, sign_in(args.auth, TEST_USER_EMAIL, TEST_USER_PASSWORD))
    rng = random.Random(1000)
    today = date.today()
    started = time.perf_counter()

    org_ids = []
    for i in range(max(1, args.count // 10)):
        name = f"{rng.choice(WORDS)} {rng.choice(KINDS)} {i + 1}"
        slug = name.lower().replace(" ", "-")
        org = api.post(
            "/organizations",
            {
                "name": name,
                "website": f"https://{slug}.example",
                "industry": rng.choice(INDUSTRIES),
            },
        )
        org_ids.append(org["id"])

    contact_ids = []
    for i in range(args.count):
        first, last = rng.choice(FIRST), rng.choice(LAST)
        contact = api.post(
            "/contacts",
            {
                "name": f"{first} {last} {i + 1}",
                "email": f"{first.lower()}.{last.lower()}{i + 1}@mail.example",
                "status": rng.choice(STATUSES),
                "organization_id": rng.choice(org_ids),
            },
        )
        contact_ids.append(contact["id"])

    for i in range(args.count):
        stage = rng.choice(STAGES)
        closed = stage in ("won", "lost")
        offset = -rng.randint(1, 300) if closed else rng.randint(-20, 150)
        api.post(
            "/deals",
            {
                "name": f"{rng.choice(SERVICES)} {i + 1}",
                "stage": stage,
                "value": rng.randrange(5_000, 150_001, 500),
                "close_date": (today + timedelta(days=offset)).isoformat(),
                "organization_id": rng.choice(org_ids),
                "contact_id": rng.choice(contact_ids),
            },
        )

    seconds = time.perf_counter() - started
    print(
        f"Added {len(org_ids)} organizations, {len(contact_ids)} contacts and {args.count} deals in {seconds:.0f}s"
    )


if __name__ == "__main__":
    main()
