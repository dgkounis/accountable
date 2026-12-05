import { describe, expect, it } from "vitest";
import { org } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { OrganizationForm, industrySuggestions } from "./OrganizationForm";

describe("organization form (R1)", () => {
  it("suggests the industries already used, once each, in order", () => {
    const orgs = [
      org(1, "A", "Logistics"),
      org(2, "B", "healthcare"),
      org(3, "C", "Logistics"),
      org(4, "D", null),
      org(5, "E", "Healthcare"),
    ];
    expect(industrySuggestions(orgs)).toEqual(["healthcare", "Logistics"]);
  });

  it("offers them on the industry field", () => {
    renderWithProviders(<OrganizationForm open onClose={() => {}} />, {
      data: { '["organizations"]': [org(1, "A", "Retail"), org(2, "B", "Energy")] },
    });
    const list = document.getElementById("industry-suggestions")!;
    expect([...list.querySelectorAll("option")].map((o) => o.getAttribute("value"))).toEqual([
      "Energy",
      "Retail",
    ]);
    expect(document.getElementById("org-industry")).toHaveAttribute("list", "industry-suggestions");
  });
});
