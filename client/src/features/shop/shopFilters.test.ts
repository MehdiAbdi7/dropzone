import { describe, expect, it } from "vitest";
import type { BrandSeries, SeriesSummary } from "@/types/api";
import { brandAfter, brandChoices, usageChoices } from "./shopFilters";

const series = (name: string, usages: string[], price: number) => ({ name, slug: name, usages, prices: [price] }) as unknown as SeriesSummary;
const groups: BrandSeries[] = [
  { brand: { name: "MacBook", slug: "macbook", logoUrl: null }, series: [series("Air", ["Ultraportable"], 90_000), series("Pro", ["Création et multimédia"], 250_000)] },
  { brand: { name: "Lenovo", slug: "lenovo", logoUrl: null }, series: [series("Legion", ["Gaming"], 180_000)] },
  { brand: { name: "HP", slug: "hp", logoUrl: null }, series: [series("Omen", ["Gaming"], 160_000)] },
];
const lines = (options: { label: string; detail: string }[]) => options.map((option) => [option.label, option.detail]);

describe("marque, usage et budget ensemble", () => {
  it("ne propose que les usages qui ont quelque chose, et dit chez qui", () => {
    expect(lines(usageChoices(groups, "macbook", null, null))).toEqual([
      ["Tous les usages", "2 séries"],
      ["Gaming", "chez Lenovo +1"],
      ["Création et calcul", "1 série"],
      ["Léger et 2-en-1", "1 série"],
    ]);
    // Le budget retire les usages hors de portée.
    expect(usageChoices(groups, "macbook", null, { min: null, max: 100_000 }).map((option) => option.value)).toEqual([null, "leger"]);
  });

  it("garde toutes les marques, avec la raison quand il n'y a rien", () => {
    expect(lines(brandChoices(groups, "gaming", { min: null, max: 170_000 }, 0))).toEqual([
      ["MacBook", "sans Gaming"],
      ["Lenovo", "hors budget"],
      ["HP", "1 série"],
    ]);
  });

  it("change de marque seulement quand l'actuelle n'a plus rien", () => {
    expect(brandAfter(groups, "gaming", null, "macbook")).toBe("lenovo");
    expect(brandAfter(groups, "gaming", null, "hp")).toBe("hp");
    expect(brandAfter(groups, "gaming", { min: null, max: 1_000 }, "macbook")).toBe("macbook");
  });
});
