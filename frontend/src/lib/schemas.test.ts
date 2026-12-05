import { describe, expect, it } from "vitest";
import {
  activitySchema,
  contactSchema,
  dealSchema,
  fieldErrors,
  organizationSchema,
  stageChangeSchema,
} from "./schemas";

const org = { name: "Acme", website: "", industry: "", notes: "" };
const contact = {
  name: "Priya",
  email: "",
  phone: "",
  job_title: "",
  organization_id: "",
  status: "lead" as const,
};
const deal = {
  name: "Fleet",
  organization_id: "",
  contact_id: "",
  stage: "new" as const,
  value: "48000",
  probability: "10",
  close_date: "",
};

describe("organization form (R1)", () => {
  it("needs only a name, up to 200 characters", () => {
    expect(organizationSchema.safeParse(org).success).toBe(true);
    expect(fieldErrors(organizationSchema.safeParse({ ...org, name: "  " }))).toEqual({
      name: "Enter a name",
    });
    expect(
      fieldErrors(organizationSchema.safeParse({ ...org, name: "x".repeat(201) })).name,
    ).toContain("200");
  });

  it("checks the website", () => {
    for (const website of [
      "acme.example",
      "ftp://acme.example",
      "http://acme",
      "https://acme .example",
    ]) {
      expect(fieldErrors(organizationSchema.safeParse({ ...org, website })).website).toContain(
        "web address",
      );
    }
    expect(organizationSchema.parse({ ...org, website: "https://acme.example" }).website).toBe(
      "https://acme.example",
    );
  });

  it("sends empty fields as null", () => {
    expect(organizationSchema.parse(org)).toEqual({
      name: "Acme",
      website: null,
      industry: null,
      notes: null,
    });
  });
});

describe("contact form (R2)", () => {
  it("checks the email format", () => {
    expect(fieldErrors(contactSchema.safeParse({ ...contact, email: "priya@acme" })).email).toBe(
      "Enter a valid email address",
    );
    expect(contactSchema.parse({ ...contact, email: "priya@acme.example" }).email).toBe(
      "priya@acme.example",
    );
  });

  it("turns the organization choice into an id", () => {
    expect(contactSchema.parse({ ...contact, organization_id: "7" }).organization_id).toBe(7);
    expect(contactSchema.parse(contact).organization_id).toBeNull();
  });
});

describe("deal form (R3, concern 5)", () => {
  it("needs a name and a value of 0 or more in whole dollars", () => {
    expect(dealSchema.parse(deal).value).toBe(48000);
    expect(dealSchema.parse({ ...deal, value: "$48,000" }).value).toBe(48000);
    expect(dealSchema.parse({ ...deal, value: "0" }).value).toBe(0);
    expect(fieldErrors(dealSchema.safeParse({ ...deal, name: "" })).name).toBe("Enter a name");
    for (const value of ["", "-5", "12.5", "lots"]) {
      expect(fieldErrors(dealSchema.safeParse({ ...deal, value })).value).toBeDefined();
    }
  });

  it("keeps the probability from 0 to 100", () => {
    expect(dealSchema.parse({ ...deal, probability: "100" }).probability).toBe(100);
    for (const probability of ["101", "-1", "", "5.5"]) {
      expect(fieldErrors(dealSchema.safeParse({ ...deal, probability })).probability).toBeDefined();
    }
  });

  it("needs a close date for Won and Lost", () => {
    for (const stage of ["won", "lost"] as const) {
      expect(fieldErrors(dealSchema.safeParse({ ...deal, stage })).close_date).toBe(
        "Enter a close date for a won or lost deal",
      );
      expect(dealSchema.safeParse({ ...deal, stage, close_date: "2026-12-03" }).success).toBe(true);
    }
    expect(dealSchema.safeParse({ ...deal, stage: "proposal" }).success).toBe(true);
  });
});

describe("activity forms (R4, R17)", () => {
  it("needs a type and a description", () => {
    const ok = {
      type: "call" as const,
      description: "Called",
      occurred_at: "2026-12-03T09:30",
      follow_up_date: "",
    };
    const parsed = activitySchema.parse(ok);
    expect(parsed.occurred_at.endsWith("Z")).toBe(true);
    expect(parsed.follow_up_date).toBeNull();
    expect(fieldErrors(activitySchema.safeParse({ ...ok, description: " " })).description).toBe(
      "Enter a description",
    );
    expect(fieldErrors(activitySchema.safeParse({ ...ok, occurred_at: "" })).occurred_at).toBe(
      "Enter a date and time",
    );
  });

  it("lets a stage change's wording and time be edited", () => {
    expect(
      stageChangeSchema.safeParse({ description: "Moved", changed_at: "2026-12-03T09:30" }).success,
    ).toBe(true);
    expect(
      fieldErrors(stageChangeSchema.safeParse({ description: "", changed_at: "2026-12-03T09:30" }))
        .description,
    ).toBeDefined();
  });
});
