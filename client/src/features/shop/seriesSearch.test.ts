import { describe, expect, it } from "vitest";
import { type SeriesEntry, matchSeries, seriesEntries } from "./seriesSearch";

const entries: SeriesEntry[] = [
  { name: "iPhone 17", brand: "Apple", category: "Smartphones", categorySlug: "smartphones", href: "/boutique/smartphones/apple/iphone-17", models: ["iPhone 17", "iPhone 17 Pro"] },
  { name: "iPhone 18", brand: "Apple", category: "Smartphones", categorySlug: "smartphones", href: "/boutique/smartphones/apple/iphone-18", models: ["iPhone 18", "iPhone 18 Pro Max"] },
  { name: "Galaxy S24", brand: "Samsung", category: "Smartphones", categorySlug: "smartphones", href: "/boutique/smartphones/samsung/galaxy-s24", models: ["Galaxy S24", "Galaxy S24 Ultra"] },
];

describe("matchSeries", () => {
  it("ne propose rien tant qu'on n'a rien tapé", () => {
    expect(matchSeries(entries, "  ")).toEqual([]);
  });

  it("trouve les séries par leur nom, sans casse ni accents", () => {
    expect(matchSeries(entries, "IPHONE").map((e) => e.name)).toEqual(["iPhone 17", "iPhone 18"]);
    expect(matchSeries(entries, "galaxy").map((e) => e.name)).toEqual(["Galaxy S24"]);
  });

  it("trouve la série d'un modèle (« iphone 18 pro max » donne la série iPhone 18)", () => {
    expect(matchSeries(entries, "iphone 18 pro max").map((e) => e.name)).toEqual(["iPhone 18"]);
  });

  it("trouve par la marque", () => {
    expect(matchSeries(entries, "samsung").map((e) => e.name)).toEqual(["Galaxy S24"]);
  });

  it("met d'abord les séries dont le nom commence par la recherche", () => {
    const list: SeriesEntry[] = [
      { name: "Pixel", brand: "Google", category: "Smartphones", categorySlug: "smartphones", href: "/a", models: ["Pixel 9 iPhone killer"] },
      { name: "iPhone 18", brand: "Apple", category: "Smartphones", categorySlug: "smartphones", href: "/b", models: ["iPhone 18"] },
    ];
    expect(matchSeries(list, "iphone").map((e) => e.name)).toEqual(["iPhone 18", "Pixel"]);
  });

  it("ne cherche que dans la catégorie de la page quand on la donne", () => {
    const list: SeriesEntry[] = [
      { name: "Galaxy S24", brand: "Samsung", category: "Smartphones", categorySlug: "smartphones", href: "/a", models: ["Galaxy S24"] },
      { name: "Galaxy Tab S9", brand: "Samsung", category: "Tablettes", categorySlug: "tablettes", href: "/b", models: ["Galaxy Tab S9"] },
    ];
    expect(matchSeries(list, "galaxy", 6, "tablettes").map((e) => e.name)).toEqual(["Galaxy Tab S9"]);
    expect(matchSeries(list, "galaxy")).toHaveLength(2);
  });

  it("garde la liste courte", () => {
    expect(matchSeries(entries, "i", 1)).toHaveLength(1);
  });
});

describe("seriesEntries", () => {
  it("construit l'adresse de la page des modèles de la série", () => {
    const list = seriesEntries(
      { name: "Smartphones", slug: "smartphones" },
      [
        {
          brand: { name: "Apple", slug: "apple", logoUrl: null },
          series: [{ name: "iPhone 18", slug: "iphone-18", coverUrl: null, models: ["iPhone 18"], fromPrice: null, soldOut: false, fallback: { image: null, color: null } }],
        },
      ],
    );
    expect(list).toEqual([
      { name: "iPhone 18", brand: "Apple", category: "Smartphones", categorySlug: "smartphones", href: "/boutique/smartphones/apple?serie=iphone-18", models: ["iPhone 18"] },
    ]);
  });
});
