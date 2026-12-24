import { describe, expect, it } from "vitest";
import { matchesUsage, usageFrom } from "./usage";

describe("le tri des PC par usage", () => {
  it("range chaque usage des fiches dans un des quatre choix", () => {
    expect(matchesUsage("Station de travail", "creation")).toBe(true);
    expect(matchesUsage("2-en-1 tactile", "leger")).toBe(true);
    expect(matchesUsage("Gaming", "bureautique")).toBe(false);
    expect(matchesUsage(null, "gaming")).toBe(false);
    expect(matchesUsage(null, null)).toBe(true);
  });

  it("ignore un usage inconnu dans l'adresse", () => {
    expect(usageFrom("gaming")).toBe("gaming");
    expect(usageFrom("n-importe-quoi")).toBeNull();
    expect(usageFrom(null)).toBeNull();
  });
});
