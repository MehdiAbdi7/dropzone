import { describe, expect, it } from "vitest";
import { joinName, splitName } from "./personName";

describe("personName", () => {
  it("assemble le prénom et le nom, sans espaces en trop", () => {
    expect(joinName({ firstName: " Amine ", lastName: "Benali" })).toBe("Amine Benali");
    expect(joinName({ firstName: "Amine", lastName: "" })).toBe("Amine");
    expect(joinName({ firstName: "", lastName: "" })).toBe("");
  });

  it("coupe au premier mot : le reste est le nom", () => {
    expect(splitName("Amine Benali")).toEqual({ firstName: "Amine", lastName: "Benali" });
    expect(splitName("  Amine   Ben  Ali ")).toEqual({ firstName: "Amine", lastName: "Ben Ali" });
    expect(splitName("Amine")).toEqual({ firstName: "Amine", lastName: "" });
    expect(splitName("")).toEqual({ firstName: "", lastName: "" });
  });
});
