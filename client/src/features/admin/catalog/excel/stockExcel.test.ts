import { describe, expect, it } from "vitest";
import { product, variant } from "../print/fixtures";
import { sheetName, stockSheets } from "./stockExcel";

const values = (rows: { value?: unknown }[][]) => rows.map((row) => row.map((cell) => cell.value ?? ""));

const products = [
  product({
    variants: [
      variant({ price: 100_000, stock: 2, purchasePrice: 80_000 }),
      variant({ id: 2, reference: "SMART0002", condition: "refurbished", grade: 9, batteryHealth: 88, price: 70_000, stock: 1 }),
      variant({ id: 3, reference: "SMART0003", stock: 0 }),
    ],
  }),
  product({ id: 2, name: "Galaxy S24", brand: { id: 2, name: "Samsung" }, category: { id: 1, name: "Smartphones" }, variants: [variant({ id: 4, reference: "SMART0004", status: "draft" })] }),
];

const options = { withEmpty: false, withPurchase: false, groupBy: "category", sortBy: "name", condition: "all" } as const;

describe("stockSheets", () => {
  it("fait un résumé puis une feuille par catégorie, triée par marque, neuf avant occasion", () => {
    const [summary, phones] = stockSheets(products, options);
    expect([summary.sheet, phones.sheet]).toEqual(["Résumé", "Smartphones"]);
    expect(values(phones.data).map((row) => [row[0], row[5], row[7], row[9]])).toEqual([
      ["Marque", "État", "Batterie (%)", "Prix (DA)"],
      ["iPhone", "Neuf", "", 100_000],
      ["iPhone", "Occasion", 88, 70_000],
      ["Samsung", "Neuf", "", 100_000],
    ]);
    expect(values(summary.data).slice(1)).toEqual([
      ["Smartphones", 4, 370_000],
      ["Total", 4, 370_000],
    ]);
  });

  it("n'écrit les prix d'achat que sur demande, et laisse vide un prix inconnu", () => {
    expect(JSON.stringify(stockSheets(products, options))).not.toContain("80000");
    const [, phones] = stockSheets(products, { ...options, withPurchase: true });
    const rows = values(phones.data);
    expect(rows[0].at(-1)).toBe("Prix d'achat (DA)");
    expect([rows[1].at(-1), rows[2].at(-1)]).toEqual([80_000, ""]);
  });

  it("ajoute les épuisés quand on les demande", () => {
    expect(stockSheets(products, { ...options, withEmpty: true })[1].data).toHaveLength(5);
  });

  it("fait une feuille par marque, par série, ou une seule", () => {
    const names = (groupBy: "brand" | "series" | "none") => stockSheets(products, { ...options, groupBy }).map((sheet) => sheet.sheet);
    expect(names("brand")).toEqual(["Résumé", "iPhone", "Samsung"]);
    expect(names("series")).toEqual(["Résumé", "iPhone · iPhone 15", "Samsung · iPhone 15"]);
    expect(names("none")).toEqual(["Résumé", "Stock"]);
  });

  it("trie par prix et ne garde que le neuf ou l'occasion", () => {
    const prices = (over: Partial<Parameters<typeof stockSheets>[1]>) =>
      values(stockSheets(products, { ...options, groupBy: "none", ...over })[1].data)
        .slice(1)
        .map((row) => row[9]);
    expect(prices({ sortBy: "priceUp" })).toEqual([70_000, 100_000, 100_000]);
    expect(prices({ sortBy: "priceDown" })).toEqual([100_000, 100_000, 70_000]);
    expect(prices({ condition: "refurbished" })).toEqual([70_000]);
    expect(prices({ condition: "new" })).toEqual([100_000, 100_000]);
  });

  it("donne des noms de feuille qu'Excel accepte, sans doublon", () => {
    const taken = new Set<string>();
    expect(sheetName("Audio / Vidéo : [tout]", taken)).toBe("Audio Vidéo tout");
    expect(sheetName("Accessoires et chargeurs très rapides", taken)).toHaveLength(31);
    expect(sheetName("Résumé", new Set(["résumé"]))).toBe("Résumé 2");
  });
});
