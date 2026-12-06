import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Deal } from "../api/types";
import { deal } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { DealCard } from "./DealCard";

const TODAY = "2026-12-03";

function show(fields: Partial<Deal>) {
  renderWithProviders(
    <DealCard
      deal={deal(1, {
        name: "POS integration",
        organization_name: "Lumen Retail Co.",
        contact_name: "Jonas Weber",
        value: 46_000,
        probability: 40,
        ...fields,
      })}
      today={TODAY}
    />,
  );
  return screen.getByTestId("deal-card");
}

describe("DealCard (R8, R18, D8)", () => {
  it("shows name, short value, organization, contact, probability and close date on an open deal", () => {
    const card = show({ stage: "proposal", close_date: "2026-12-22" });
    expect(card).toHaveTextContent("POS integration");
    expect(card).toHaveTextContent("$46k");
    expect(card).toHaveTextContent("Lumen Retail Co. · Jonas Weber");
    expect(card).toHaveTextContent("40%");
    expect(screen.getByText("22 Dec")).toHaveClass("mono");
    expect(card).not.toHaveClass("compact");
  });

  it("gives a late open deal the ring, the Late tag and a dark Raspberry date", () => {
    const card = show({ stage: "proposal", close_date: "2026-11-27", is_late: true });
    expect(card).toHaveClass("late");
    expect(screen.getByText("Late")).toHaveClass("tag-late");
    expect(screen.getByText("27 Nov")).toHaveClass("late-text");
  });

  it("doesn't mark an open deal that isn't late", () => {
    const card = show({ stage: "proposal", close_date: "2026-12-22", is_late: false });
    expect(card).not.toHaveClass("late");
    expect(screen.queryByText("Late")).toBeNull();
    expect(screen.getByText("22 Dec")).not.toHaveClass("late-text");
  });

  it("never marks a Won or Lost deal as late, even with a past close date", () => {
    const card = show({ stage: "won", close_date: "2026-11-10", is_late: true });
    expect(card).not.toHaveClass("late");
    expect(screen.queryByText("Late")).toBeNull();
  });

  it("shows Won and Lost deals compactly: name, full value and close date", () => {
    const card = show({ stage: "lost", close_date: "2026-11-05", probability: 0 });
    expect(card).toHaveClass("compact");
    expect(card).toHaveTextContent("POS integration");
    expect(card).toHaveTextContent("$46,000");
    expect(screen.getByText("5 Nov")).toHaveClass("mono");
    expect(card).not.toHaveTextContent("Lumen Retail Co.");
    expect(card).not.toHaveTextContent("0%");
  });
});
