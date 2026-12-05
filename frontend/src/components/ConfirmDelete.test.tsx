import { describe, expect, it } from "vitest";
import { deleteMessage } from "./ConfirmDelete";

describe("delete confirmations (R11, D5)", () => {
  it("says an organization's contacts and deals are kept", () => {
    const target = { kind: "organizations" as const, id: 1, name: "Acme" };
    expect(deleteMessage(target, { contacts: 4, deals: 3 })).toEqual([
      "Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone.",
    ]);
    expect(deleteMessage(target, { contacts: 1, deals: 0 })).toEqual([
      "Its 1 contact will be kept, with no organization. This can't be undone.",
    ]);
    expect(deleteMessage(target, { contacts: 0, deals: 0 })).toEqual(["This can't be undone."]);
  });

  it("says a contact's activities go and their deals stay", () => {
    const target = { kind: "contacts" as const, id: 1, name: "Priya Shah" };
    expect(deleteMessage(target, { activities: 6, deals: 2 })).toEqual([
      "This also deletes 6 activities logged on Priya Shah. The 2 deals where Priya Shah is the main contact will be kept, with no main contact. This can't be undone.",
    ]);
    expect(deleteMessage(target, { activities: 1, deals: 1 })).toEqual([
      "This also deletes 1 activity logged on Priya Shah. The deal where Priya Shah is the main contact will be kept, with no main contact. This can't be undone.",
    ]);
    expect(deleteMessage(target, { activities: 0, deals: 0 })).toEqual(["This can't be undone."]);
  });

  it("says a deal's activities and stage history go", () => {
    const target = { kind: "deals" as const, id: 1, name: "Fleet tracking rollout" };
    expect(deleteMessage(target, { activities: 3 })).toEqual([
      "This also deletes its 3 activities and its stage history. This can't be undone.",
    ]);
    expect(deleteMessage(target, { activities: 0 })).toEqual([
      "This also deletes its stage history. This can't be undone.",
    ]);
  });
});
