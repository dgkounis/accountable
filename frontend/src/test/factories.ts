import type { Contact, Deal, Organization, UserRef } from "../api/types";

const stamp = "2026-12-01T10:00:00Z";

export const PRIYA: UserRef = { id: "user-priya", name: "Priya Shah" };
export const SAM: UserRef = { id: "user-sam", name: "Sam Lee" };
export const SAMPLE_DATA: UserRef = { id: "sample-data", name: "Sample data" };

/** `created_by` and `updated_by` for a record page's data. */
export function authors(created: UserRef = PRIYA, updated: UserRef = created) {
  return { created_by: created, updated_by: updated };
}

/** A record added by Priya on 1 December and last changed by Sam on 2 December. */
export const CHANGED = {
  ...authors(PRIYA, SAM),
  created_at: stamp,
  updated_at: "2026-12-02T10:00:00Z",
};

/** A record nobody has changed since Priya added it. */
export const UNCHANGED = { ...authors(PRIYA), created_at: stamp, updated_at: stamp };

export function org(id: number, name: string, industry: string | null = null): Organization {
  return {
    id,
    name,
    industry,
    website: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    created_at: stamp,
    updated_at: stamp,
  };
}

export function contact(id: number, name: string, organization_id: number | null = null): Contact {
  return {
    id,
    name,
    organization_id,
    organization_name: null,
    email: null,
    phone: null,
    job_title: null,
    status: "lead",
    created_at: stamp,
    updated_at: stamp,
  };
}

export function deal(id: number, fields: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    stage: "new",
    furthest_stage: "new",
    value: 10_000,
    probability: 10,
    expected_revenue: 1_000,
    close_date: null,
    is_late: false,
    position: 0,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    created_at: stamp,
    updated_at: stamp,
    ...fields,
  };
}
