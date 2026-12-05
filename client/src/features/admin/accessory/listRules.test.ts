import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";
import { filterAccessories, rowSummary } from "./listRules";

const items = [
  { name: "Câble Apple", maker: { id: 1 } },
  { name: "Bloc Anker", maker: { id: 2 } },
  { name: "Verre", maker: null },
];

describe("filterAccessories", () => {
  it("cherche sans tenir compte des accents ni de l'ordre des mots", () => {
    expect(filterAccessories(items, "cable", "all").map((p) => p.name)).toEqual(["Câble Apple"]);
    expect(filterAccessories(items, "apple CAB", "all").map((p) => p.name)).toEqual(["Câble Apple"]);
    expect(filterAccessories(items, "  ", "all")).toHaveLength(3);
  });

  it("filtre par marque", () => {
    expect(filterAccessories(items, "", 2).map((p) => p.name)).toEqual(["Bloc Anker"]);
  });
});

describe("rowSummary", () => {
  it("dit « Dès » et le nombre de versions quand il y en a plusieurs", () => {
    expect(rowSummary({ minPrice: 3500, variantCount: 5 })).toBe(`Dès ${formatPrice(3500)} · 5 versions`);
    expect(rowSummary({ minPrice: 6500, variantCount: 1 })).toBe(formatPrice(6500));
  });
});
