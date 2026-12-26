import { describe, expect, it } from "vitest";
import type { DeviceModel } from "@/features/admin/api/catalogApi";
import { modelsWithoutSheet, newSheetHref, type Shelf } from "./sheetless";

const model = (id: number, name: string, more: Partial<DeviceModel> = {}): DeviceModel => ({ id, name, brand: "Apple", slug: name, kind: "phone", releaseYear: null, usage: 0, colors: [], categoryId: 1, brandId: 2, seriesId: 3, products: 0, ...more });
const models = [model(1, "iPhone 17"), model(2, "iPhone 17 Pro Max"), model(3, "iPhone 16", { products: 1 }), model(4, "Galaxy S25", { brand: "Samsung", brandId: 5 })];
const all: Shelf = { categoryId: null, brandId: null, seriesId: null, q: "" };
const names = (shelf = all) => modelsWithoutSheet(models, shelf).map((one) => one.name);

describe("les modèles sans fiche", () => {
  it("laisse ceux qui en ont une, et met le meilleur d'abord", () => {
    expect(names()).toEqual(["iPhone 17 Pro Max", "iPhone 17", "Galaxy S25"]);
  });

  it("suit le rayon et la recherche", () => {
    expect(names({ ...all, brandId: 5 })).toEqual(["Galaxy S25"]);
    expect(names({ ...all, q: "pro" })).toEqual(["iPhone 17 Pro Max"]);
  });

  it("mène à la création de la fiche, rayon rempli", () => {
    expect(newSheetHref(models[0])).toBe("/admin/produits/nouveau?modele=1&categorie=1&marque=2&nom=iPhone%2017");
  });
});
