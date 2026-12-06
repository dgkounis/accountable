# Spec: Sample data

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Requirements

### Screens and behavior

**R22 Sample data**: see D10.

## Design

### D10 Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts, on SQLite or on a new Supabase database. It's for a small team selling software and services to other businesses.

- The sample data is built by `backend/app/seed.py` with a fixed random seed, so it's the same every time. All its dates are relative to the day it's generated, so it never looks out of date.
- About 15 organizations in B2B software and services sectors: logistics, healthcare, retail, financial services, manufacturing, education, hospitality and others. Each has a believable name and website (with `.example` domains, so no real company is used).
- About 50 contacts, spread across organizations with 1 to 6 each, plus 2 with no organization: roughly 18 leads, 14 qualified and 18 customers. Names come from a range of backgrounds.
- About 40 deals, named after the service sold ("Fleet tracking rollout", "Data platform migration"), worth $5,000 to $150,000:
  - about 14 won and 6 lost, spread across the past 12 months
  - about 20 open, spread over all four open stages
  - close dates mostly in the next 4 months, with 4 open deals already late
- Stage history: each deal has a believable series of stage changes, so the timelines look real. Each deal's `furthest_stage` matches its history.
- About 120 activities on contacts and deals, mostly over the past 6 months:
  - about 6 follow-ups overdue
  - about 6 coming up in the next 7 days
  - a few further out
  - several done
- Every record, activity and stage change in it is by the "Sample data" user (decision 14).
- Because the won and lost deals are spread over the past 12 months, the dashboard's comparison with the 12 months before shows a large rise. That's correct for the data.
