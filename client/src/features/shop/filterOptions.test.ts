import { describe, expect, it } from "vitest";
import type { BrandSeries } from "@/types/api";
import { deviceBrandOptions } from "./filterOptions";

const brand = (name: string, slug: string, seriesCount: number, logoUrl: string | null = null): BrandSeries => ({
  brand: { name, slug, logoUrl },
  series: Array.from({ length: seriesCount }, (_, i) => ({
    name: `Série ${i}`,
    slug: `serie-${i}`,
    coverUrl: null,
  })) as BrandSeries["series"],
});

describe("deviceBrandOptions", () => {
  const groups = [brand("Apple", "apple", 3, "/brands/apple.svg"), brand("Honor", "honor", 1)];

  it("liste les marques avec leur nombre de séries et leur logo", () => {
    expect(deviceBrandOptions(groups, 0)).toEqual([
      { value: "apple", label: "Apple", detail: "3 séries", logoUrl: "/brands/apple.svg" },
      { value: "honor", label: "Honor", detail: "1 série", logoUrl: "/brands/honor.svg" },
    ]);
  });

  it("ajoute « Autres » en dernier quand des produits n'ont pas de marque", () => {
    const options = deviceBrandOptions(groups, 5);
    expect(options.at(-1)).toEqual({ value: "autres", label: "Autres", detail: "5 modèles", logoUrl: null });
    expect(options).toHaveLength(3);
  });

  it("met « modèle » au singulier pour un seul produit sans marque", () => {
    expect(deviceBrandOptions(groups, 1).at(-1)?.detail).toBe("1 modèle");
  });
});
