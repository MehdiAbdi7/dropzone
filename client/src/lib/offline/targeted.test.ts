import { describe, expect, it } from "vitest";
import { isUntouched, parseChanges, type CatalogChanges } from "./targeted";

const CHANGES: CatalogChanges = { products: [7], categories: ["smartphones"], series: ["smartphones/apple/iphone-12"], seriesIds: [3], queries: ["iPhone 12"] };

describe("les pages que le téléphone peut sauter", () => {
  it("reprend ce qui est désigné, saute le reste des quatre familles", () => {
    expect(isUntouched("/admin/products/7", CHANGES)).toBe(false);
    expect(isUntouched("/admin/products/8", CHANGES)).toBe(true);
    expect(isUntouched("/admin/catalog/series/3", CHANGES)).toBe(false);
    expect(isUntouched("/admin/catalog/series/4", CHANGES)).toBe(true);
    expect(isUntouched("/series/smartphones/apple/iphone-12", CHANGES)).toBe(false);
    expect(isUntouched("/series/smartphones/apple/iphone-13", CHANGES)).toBe(true);
    expect(isUntouched("/admin/variants?category=smartphones&limit=200&q=iPhone+12", CHANGES)).toBe(false);
    expect(isUntouched("/admin/variants?category=smartphones&limit=200&q=iPhone+13", CHANGES)).toBe(true);
    expect(isUntouched("/admin/variants?category=smartphones&limit=200", CHANGES)).toBe(false);
    expect(isUntouched("/admin/variants?category=pc&limit=200&q=iPhone+12", CHANGES)).toBe(true);
  });

  it("les couleurs d'un modèle, seulement si le serveur désigne les modèles", () => {
    expect(isUntouched("/admin/models/5/colors", CHANGES)).toBe(false);
    expect(isUntouched("/admin/models/5/colors", { ...CHANGES, modelIds: [4] })).toBe(true);
    expect(isUntouched("/admin/models/4/colors", { ...CHANGES, modelIds: [4] })).toBe(false);
  });

  it("au moindre doute, redemande", () => {
    for (const url of ["/categories", "/colors", "/series?category=smartphones", "/admin/products?page=1&sort=recent", "/admin/catalog/brands/2", "/admin/variants?q=x", "/nouvelle/page"]) {
      expect(isUntouched(url, CHANGES)).toBe(false);
    }
    expect(parseChanges(null)).toBeNull();
    expect(parseChanges({ products: [] })).toBeNull();
  });
});
