import { describe, expect, it } from "vitest";
import type { Category } from "@/types/api";
import { categoryOptions } from "./categoryOptions";

const phones = { name: "Smartphones", slug: "smartphones", kind: "phone", productCount: 70, photos: [], fallbackImage: "a.webp", minPrice: 5 } as unknown as Category;
const extras = { name: "Accessoires", slug: "accessoires", kind: "accessory", productCount: 20, photos: [], fallbackImage: null } as unknown as Category;

describe("les catégories de la fenêtre des résultats", () => {
  it("mènent à leurs résultats, sans aucun filtre", () => {
    expect(categoryOptions([phones, extras]).map(({ name, href }) => [name, href])).toEqual([
      ["Smartphones", "/boutique/smartphones?etat=tous"],
      ["Accessoires", "/boutique/accessoires?type=tous"],
    ]);
  });

  it("disent leur nombre et n'envoient que leurs photos", () => {
    const [option] = categoryOptions([phones]);
    expect(option.count).toMatch(/^70 /);
    expect(option.art).toEqual({ kind: "phone", photos: [], fallbackImage: "a.webp" });
  });
});
