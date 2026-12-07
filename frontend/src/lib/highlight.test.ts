import { describe, expect, it } from "vitest";
import { highlight } from "./highlight";

describe("highlight (D15)", () => {
  it("splits a name around the part that matches, ignoring case", () => {
    expect(highlight("Acme Logistics", "LOG")).toEqual({
      before: "Acme ",
      match: "Log",
      after: "istics",
    });
  });

  it("matches letters with accents in any case, and ignores spaces around the text", () => {
    expect(highlight("ZOË Adams", "  zoë ")).toEqual({ before: "", match: "ZOË", after: " Adams" });
  });

  it("marks only the first match", () => {
    expect(highlight("Banana", "an")).toEqual({ before: "B", match: "an", after: "ana" });
  });

  it("leaves the name whole when nothing matches or the text is empty", () => {
    expect(highlight("Acme", "zz")).toEqual({ before: "Acme", match: "", after: "" });
    expect(highlight("Acme", " ")).toEqual({ before: "Acme", match: "", after: "" });
  });

  it("leaves the name whole when lower case changes its length", () => {
    expect(highlight("İstanbul Partners", "partners").match).toBe("");
  });
});
