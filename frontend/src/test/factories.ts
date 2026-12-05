import type { Contact, Deal, Organization } from "../api/types";

const stamp = "2026-12-01T10:00:00Z";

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
