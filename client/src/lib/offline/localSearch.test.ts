import { describe, expect, it } from "vitest";
import { searchHistory, searchLocally, type ProductHit } from "./localSearch";

const row = (id: number, over: Partial<ProductHit>): ProductHit => ({ id, name: `Produit ${id}`, category: { slug: "smartphones" }, newStock: 1, refurbishedAvailable: 0, ...over });
const rows = [
  row(1, { name: "iPhone 13", brandId: 2, seriesId: 7, references: ["51057", "356789012345678"] }),
  row(2, { name: "Galaxy S23", brandId: 3, seriesId: 9, newStock: 0, missing: ["photo"] }),
  row(3, { name: "HP EliteBook", category: { slug: "ordinateurs-portables" } }),
];
const ids = (key: string) => (searchLocally(key, rows).data as ProductHit[]).map(({ id }) => id);

describe("la recherche du Stock sans réseau", () => {
  it("retrouve par nom, référence ou IMEI", () => {
    expect(ids("/admin/products?q=iphone13")).toEqual([1]);
    expect(ids("/admin/products?q=51057")).toEqual([1]);
    expect(ids("/admin/products?q=3567890")).toEqual([1]);
  });
  it("filtre par rayon, marque, série, stock et vitrine", () => {
    expect(ids("/admin/products?category=ordinateurs-portables")).toEqual([3]);
    expect(ids("/admin/products?brand=3")).toEqual([2]);
    expect(ids("/admin/products?series=7")).toEqual([1]);
    expect(ids("/admin/products?stock=out")).toEqual([2]);
    expect(ids("/admin/products?showcase=incomplete")).toEqual([2]);
  });
  it("découpe en pages", () => {
    expect(searchLocally("/admin/products?limit=2&page=2", rows).pagination).toEqual({ page: 2, limit: 2, total: 3, pages: 2 });
  });
});

describe("la recherche des clients sans réseau", () => {
  const clients = [{ id: 1, firstName: "Ali", lastName: "Ben", email: "ali@x.dz", phone: "0555 12 34 56", createdAt: "2026-01-01", _count: { orders: 0 } }];
  it("retrouve par téléphone, avec ou sans espaces", () => {
    expect(searchLocally("/admin/customers?q=0555123456", clients).pagination.total).toBe(1);
    expect(searchLocally("/admin/customers?q=zzz", clients).pagination.total).toBe(0);
  });
});

describe("la recherche des Statistiques sans réseau", () => {
  it("filtre les ventes et les réparations par nom, téléphone ou référence", () => {
    const sale = { reference: "261226-02", fullName: "Karim Essai", phone: "0555123456" };
    const found = searchHistory({ total: 5, orders: [sale, { ...sale, fullName: "Autre", phone: "0666", reference: "1" }], repairs: [sale] }, "karim");
    expect(found).toEqual({ total: 5, orders: [sale], repairs: [sale] });
  });
});
