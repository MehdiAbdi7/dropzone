import { describe, expect, it } from "vitest";
import type { Category } from "@/types/api";
import { categoryOptions } from "./categoryOptions";

const phones = { name: "Smartphones", slug: "smartphones", kind: "phone", productCount: 70, photos: [], fallbackImage: "a.webp", minPrice: 5 } as unknown as Category;
const extras = { name: "Accessoires", slug: "accessoires", kind: "accessory", productCount: 20, photos: [], fallbackImage: null } as unknown as Category;

describe("les catégories de la fenêtre du titre", () => {
  it("mènent à leur page, sans aucun filtre", () => {
    expect(categoryOptions([phones, extras]).map(({ name, href }) => [name, href])).toEqual([
      ["Smartphones", "/boutique/smartphones"],
      ["Accessoires", "/boutique/accessoires"],
    ]);
  });

  it("gardent « Occasion », avec leur nombre d'occasions, là où il y en a", () => {
    const [first, second] = categoryOptions([phones, extras], [{ ...phones, productCount: 27 }]);
    expect(first.deals?.href).toBe("/boutique/smartphones?etat=occasion");
    expect(first.deals?.count).toMatch(/^27 /);
    expect(first.count).toMatch(/^70 /);
    expect(second.deals).toBeUndefined();
  });

  it("disent leur nombre et n'envoient que leurs photos", () => {
    const [option] = categoryOptions([phones]);
    expect(option.count).toMatch(/^70 /);
    expect(option.art).toEqual({ kind: "phone", photos: [], fallbackImage: "a.webp" });
  });
});
