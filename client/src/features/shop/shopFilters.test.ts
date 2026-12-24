import { expect, it } from "vitest";
import type { BrandSeries, SeriesSummary } from "@/types/api";
import { brandChoices } from "./shopFilters";

const series = (name: string, price: number) => ({ name, slug: name, prices: [price] }) as unknown as SeriesSummary;
const groups: BrandSeries[] = [
  { brand: { name: "Lenovo", slug: "lenovo", logoUrl: null }, series: [series("Legion", 180_000)] },
  { brand: { name: "HP", slug: "hp", logoUrl: null }, series: [series("Omen", 160_000), series("Pavilion", 70_000)] },
];
const lines = (options: { label: string; detail: string }[]) => options.map((option) => [option.label, option.detail]);

it("garde toutes les marques, avec la raison quand il n'y a rien dans le budget", () => {
  expect(lines(brandChoices(groups, null))).toEqual([
    ["Lenovo", "1 série"],
    ["HP", "2 séries"],
  ]);
  expect(lines(brandChoices(groups, { min: null, max: 170_000 }))).toEqual([
    ["Lenovo", "hors budget"],
    ["HP", "2 séries"],
  ]);
});
