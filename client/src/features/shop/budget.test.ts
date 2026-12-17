import { describe, expect, it } from "vitest";
import type { BrandSeries } from "@/types/api";
import { budgetFrom, budgetLabel, budgetSearch, filterByBudget, budgetGap, inBudget, makeBudget, nearestOutside, priceOutOfBudget } from "./budget";

const series = (slug: string, prices: number[]) => ({ name: slug, slug, coverUrl: null, models: [], prices, fromPrice: prices[0] ?? null, soldOut: prices.length === 0, fallback: { image: null, color: null } });
const groups: BrandSeries[] = [
  { brand: { slug: "a", name: "A", logoUrl: null }, series: [series("large", [50_000, 150_000]), series("milieu", [80_000])] },
  { brand: { slug: "b", name: "B", logoUrl: null }, series: [series("vide", [])] },
];

describe("le budget", () => {
  it("se lit depuis un texte tapé, remet les bornes dans l'ordre et vaut null s'il est vide", () => {
    expect(makeBudget("40 000", "80 000 DA")).toEqual({ min: 40_000, max: 80_000 });
    expect(makeBudget("90000", "40000")).toEqual({ min: 40_000, max: 90_000 });
    expect(makeBudget("", "60000")).toEqual({ min: null, max: 60_000 });
    expect(makeBudget("", "abc")).toBeNull();
    expect(makeBudget("0", "")).toBeNull();
  });

  it("garde une série qui a au moins un appareil en stock dans la fourchette", () => {
    const shown = filterByBudget(groups, { min: 70_000, max: 90_000 });
    expect(shown.map((group) => group.series.map((one) => one.slug))).toEqual([["milieu"]]);
    expect(filterByBudget(groups, null)).toBe(groups);
  });

  it("une API pas encore à jour : le « à partir de » sert de prix", () => {
    const old: BrandSeries[] = [{ ...groups[0], series: [{ ...series("vieux", []), prices: undefined, fromPrice: 60_000 }] }];
    expect(filterByBudget(old, { min: null, max: 70_000 })).toHaveLength(1);
  });

  it("dit ce qui est hors budget et de combien on dépasse", () => {
    expect(inBudget(80_000, { min: 40_000, max: 80_000 })).toBe(true);
    expect(priceOutOfBudget([50_000, 150_000], { min: 70_000, max: 90_000 })).toBe(true);
    expect(priceOutOfBudget([], { min: 70_000, max: 90_000 })).toBe(false);
    expect(budgetGap(95_000, { min: null, max: 80_000 })).toMatch(/15.000 DA au-dessus/);
    expect(budgetGap(20_000, { min: 40_000, max: 80_000 })).toBe("Moins cher que votre minimum");
    expect(budgetGap(50_000, { min: 40_000, max: 80_000 })).toBeNull();
  });

  it("propose le prix le plus proche quand rien ne rentre", () => {
    expect(nearestOutside([50_000, 150_000], { min: 90_000, max: 100_000 })).toBe(50_000);
    expect(nearestOutside([50_000, 120_000], { min: 90_000, max: 100_000 })).toBe(120_000);
  });

  it("s'écrit et se relit dans l'adresse", () => {
    expect(budgetSearch("usage=gaming&min=1", { min: null, max: 80_000 })).toBe("usage=gaming&max=80000");
    expect(budgetSearch("max=5", null)).toBe("");
    expect(budgetFrom(new URLSearchParams("min=40000&max=80000"))).toEqual({ min: 40_000, max: 80_000 });
    expect(budgetLabel({ min: null, max: 80_000 })).toMatch(/^Jusqu'à 80/);
  });
});
