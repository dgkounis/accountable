import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contact, deal, org } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { DealForm, contactGroups } from "./DealForm";

const data = {
  '["organizations"]': [org(1, "Acme Logistics"), org(2, "Bramble Health")],
  '["contacts"]': [
    contact(10, "Zoe Adams", 1),
    contact(11, "Amara Nwosu", 2),
    contact(12, "Ben Carter", 1),
    contact(13, "Lily Chen"),
  ],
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
    expect(
      within(groups[0])
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Ben Carter", "Zoe Adams"]);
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
      <DealForm
        open
        onClose={() => {}}
        deal={deal(5, { stage: "negotiation", probability: 60, close_date: "2027-01-20" })}
      />,
      { data },
    );
    await userEvent.selectOptions(screen.getByLabelText("Stage"), "won");
    expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("100");
    expect(screen.getByLabelText("Close date")).toHaveValue("2026-12-03");
  });

  it("puts back the saved probability and close date when the stage is changed and changed back", async () => {
    renderWithProviders(
      <DealForm
        open
        onClose={() => {}}
        deal={deal(5, { stage: "negotiation", probability: 55, close_date: "2027-01-20" })}
      />,
      { data },
    );
    await userEvent.selectOptions(screen.getByLabelText("Stage"), "won");
    expect(screen.getByLabelText("Close date")).toHaveValue("2026-12-03");
    await userEvent.selectOptions(screen.getByLabelText("Stage"), "negotiation");
    expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("55");
    expect(screen.getByLabelText("Close date")).toHaveValue("2027-01-20");
  });

  describe("what an edit sends (concern 9)", () => {
    afterEach(() => vi.unstubAllGlobals());

    async function submitEdit(change: () => Promise<void>) {
      // Answer the save; leave the reloads that follow it waiting, so the pre-filled lists stay.
      const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
        init?.method === "PATCH"
          ? Promise.resolve(new Response(JSON.stringify(deal(5)), { status: 200 }))
          : new Promise<Response>(() => {}),
      );
      vi.stubGlobal("fetch", fetchMock);
      renderWithProviders(
        <DealForm
          open
          onClose={() => {}}
          deal={deal(5, { stage: "negotiation", probability: 60, close_date: "2026-11-20" })}
        />,
        { data },
      );
      await change();
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
      const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      return JSON.parse(String(init.body));
    }

    it("leaves out the probability and close date when they follow the stage", async () => {
      const body = await submitEdit(() =>
        userEvent.selectOptions(screen.getByLabelText("Stage"), "won"),
      );
      expect(body.stage).toBe("won");
      expect(body).not.toHaveProperty("probability");
      expect(body).not.toHaveProperty("close_date");
    });

    it("sends a close date typed by hand, even when it's the saved one", async () => {
      const body = await submitEdit(async () => {
        await userEvent.selectOptions(screen.getByLabelText("Stage"), "won");
        const close = screen.getByLabelText("Close date");
        await userEvent.clear(close);
        await userEvent.type(close, "2026-11-20");
      });
      expect(body.close_date).toBe("2026-11-20");
    });
  });

  it("shows errors under the fields", async () => {
    renderWithProviders(<DealForm open onClose={() => {}} />, { data });
    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(screen.getByText("Enter a value")).toBeInTheDocument();
  });
});
