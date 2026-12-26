import { describe, expect, it } from "vitest";
import { tierOf } from "./modelTier";

const best = (names: string[]) => names.toSorted((a, b) => tierOf(b) - tierOf(a));

describe("la gamme d'un modèle", () => {
  it("range les iPhone du Pro Max au plus simple", () => {
    expect(best(["iPhone 16e", "iPhone 16", "iPhone 16 Plus", "iPhone 16 Pro", "iPhone 16 Pro Max"])).toEqual(["iPhone 16 Pro Max", "iPhone 16 Pro", "iPhone 16 Plus", "iPhone 16", "iPhone 16e"]);
    expect(best(["iPhone 17", "iPhone Air", "iPhone 17 Pro"])).toEqual(["iPhone 17 Pro", "iPhone Air", "iPhone 17"]);
  });

  it("met l'Ultra devant, et le FE derrière le simple", () => {
    expect(best(["Galaxy S25", "Galaxy S25 FE", "Galaxy S25+", "Samsung Galaxy S25 Ultra", "Galaxy S25 Edge"])).toEqual(["Samsung Galaxy S25 Ultra", "Galaxy S25+", "Galaxy S25 Edge", "Galaxy S25", "Galaxy S25 FE"]);
  });

  it("ne prend pas une génération pour un modèle d'entrée", () => {
    expect(tierOf("iPad (10e génération)")).toBe(tierOf("iPad (A16)"));
    expect(tierOf("iPhone SE (3e génération)")).toBeLessThan(tierOf("iPhone XR"));
    expect(tierOf("Galaxy Tab S6 Lite")).toBeLessThan(tierOf("EliteBook 840 G8"));
  });
});
