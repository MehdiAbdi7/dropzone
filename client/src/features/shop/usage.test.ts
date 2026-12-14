import { describe, expect, it } from "vitest";
import type { BrandSeries, SeriesSummary } from "@/types/api";
import { filterByUsage, hasUsages, matchesUsage, usageOptions } from "./usage";

const series = (name: string, usages?: string[]) => ({ name, slug: name, usages }) as SeriesSummary;
const groups: BrandSeries[] = [
  { brand: { name: "HP", slug: "hp", logoUrl: null }, series: [series("Omen", ["Gaming"]), series("EliteBook", ["Bureautique professionnelle", "Ultraportable"])] },
  { brand: { name: "Dell", slug: "dell", logoUrl: null }, series: [series("Latitude", ["Bureautique professionnelle"])] },
];

describe("le tri des PC par usage", () => {
  it("range chaque usage des fiches dans un des quatre choix", () => {
    expect(matchesUsage("Station de travail", "creation")).toBe(true);
    expect(matchesUsage("2-en-1 tactile", "leger")).toBe(true);
    expect(matchesUsage("Gaming", "bureautique")).toBe(false);
    expect(matchesUsage(null, "gaming")).toBe(false);
    expect(matchesUsage(null, null)).toBe(true);
  });

  it("garde les séries qui ont un PC de cet usage, et les marques qui ont de telles séries", () => {
    const gaming = filterByUsage(groups, "gaming");
    expect(gaming.map((group) => group.brand.slug)).toEqual(["hp"]);
    expect(gaming[0].series.map((one) => one.name)).toEqual(["Omen"]);
    expect(filterByUsage(groups, null)).toEqual(groups);
  });

  it("compte les séries de la marque affichée pour chaque choix", () => {
    expect(usageOptions(groups[0].series).map((option) => [option.label, option.detail])).toEqual([
      ["Tous les usages", "2"],
      ["Gaming", "1"],
      ["Bureautique", "1"],
      ["Création et calcul", "0"],
      ["Léger et 2-en-1", "1"],
    ]);
  });

  it("ne propose pas le tri quand l'API ne donne aucun usage", () => {
    expect(hasUsages(groups)).toBe(true);
    expect(hasUsages([{ ...groups[0], series: [series("Omen")] }])).toBe(false);
  });
});
