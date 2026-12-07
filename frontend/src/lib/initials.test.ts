import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials (D13)", () => {
  it("takes the first letter of the first and last words, in capitals", () => {
    expect(initials("Priya Shah")).toBe("PS");
    expect(initials("ana maria de souza")).toBe("AS");
  });

  it("gives one letter for a name of one word, or an email", () => {
    expect(initials("Priya")).toBe("P");
    expect(initials("priya.shah@example.com")).toBe("P");
  });

  it("ignores spaces around the name, and keeps letters with accents whole", () => {
    expect(initials("  Émile   Zola  ")).toBe("ÉZ");
  });

  it("gives nothing for an empty name", () => {
    expect(initials("  ")).toBe("");
  });
});
