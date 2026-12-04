import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { contact, deal, org } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { DealForm, contactGroups } from "./DealForm";

const data = {
  '["organizations"]': [org(1, "Acme Logistics"), org(2, "Bramble Health")],
  '["contacts"]': [contact(10, "Zoe Adams", 1), contact(11, "Amara Nwosu", 2), contact(12, "Ben Carter", 1), contact(13, "Lily Chen")],
  '["meta"]': { today: "2026-12-03", stages: [], statuses: [], activity_types: [] },
};

describe("deal form (R3, R7)", () => {
  it("lists the chosen organization's contacts first", () => {
    const groups = contactGroups(data['["contacts"]'], 1);
    expect(groups.atOrganization.map((c) => c.name)).toEqual(["Ben Carter", "Zoe Adams"]);
    expect(groups.others.map((c) => c.name)).toEqual(["Amara Nwosu", "Lily Chen"]);
    expect(contactGroups(data['["contacts"]'], null).others).toHaveLength(4);
  });

  it("reorders the picker when an organization is chosen", async () => {
    renderWithProviders(<DealForm open onClose={() => {}} />, { data });
    await userEvent.selectOptions(screen.getByLabelText("Organization"), "1");
    const picker = screen.getByLabelText("Main contact");
    const groups = within(picker).getAllByRole("group");
    expect(groups[0]).toHaveAttribute("label", "At this organization");
    expect(within(groups[0]).getAllByRole("option").map((o) => o.textContent)).toEqual(["Ben Carter", "Zoe Adams"]);
  });

  it("fills in the stage when opened from a pipeline column", () => {
    renderWithProviders(<DealForm open onClose={() => {}} initialStage="proposal" />, { data });
    expect(screen.getByLabelText("Stage")).toHaveValue("proposal");
    expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("40");
  });

  it("fills the probability with the stage's usual one until it's changed by hand", async () => {
    renderWithProviders(<DealForm open onClose={() => {}} />, { data });
    const probability = screen.getByLabelText("Probability of close (%)");
    expect(probability).toHaveValue("10");
    await userEvent.selectOptions(screen.getByLabelText("Stage"), "negotiation");
    expect(probability).toHaveValue("60");
    await userEvent.clear(probability);
    await userEvent.type(probability, "75");
    await userEvent.selectOptions(screen.getByLabelText("Stage"), "qualified");
    expect(probability).toHaveValue("75");
  });

  it("sets the close date to today when an existing deal is changed to Won", async () => {
    renderWithProviders(
      <DealForm open onClose={() => {}} deal={deal(5, { stage: "negotiation", probability: 60, close_date: "2027-01-20" })} />,
      { data },
    );
    await userEvent.selectOptions(screen.getByLabelText("Stage"), "won");
    expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("100");
    expect(screen.getByLabelText("Close date")).toHaveValue("2026-12-03");
  });

  it("shows errors under the fields", async () => {
    renderWithProviders(<DealForm open onClose={() => {}} />, { data });
    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(screen.getByText("Enter a value")).toBeInTheDocument();
  });
});
