import { describe, expect, it } from "vitest";
import { product, variant } from "./fixtures";
import { sheetName, stockWorkbook } from "./stockExcel";
import { stockSheet } from "./stockSheet";
import type { Filters } from "./stockExport";

const products = [
  product({
    variants: [
      variant({ price: 100_000, stock: 2, purchasePrice: 80_000, options: { Stockage: "128 Go" } }),
      variant({ id: 2, reference: "SMART0002", condition: "refurbished", grade: 9, batteryHealth: 88, price: 70_000, stock: 1 }),
    ],
  }),
  product({ id: 2, name: "Galaxy S24", brand: { id: 2, name: "Samsung" }, series: { id: 2, name: "Galaxy S" }, model: { id: 2, name: "Galaxy S24" }, variants: [variant({ id: 4, reference: "SMART0004" })] }),
];
const filters: Filters = { categories: ["Smartphones"], hidden: [], conditions: ["new", "refurbished"], stock: ["in"], statuses: ["published"] };
const input = { products, filters, sortBy: "name" as const, withPurchase: false, day: "2026-12-17" };
const texts = (row: ({ value?: unknown } | null)[]) => row.map((cell) => cell?.value ?? "");

describe("stockWorkbook", () => {
  it("un résumé titré et daté, puis un onglet par marque qui sépare neufs et occasions", () => {
    const [summary, apple, samsung] = stockWorkbook(input);
    expect([summary.sheet, apple.sheet, samsung.sheet]).toEqual(["Résumé", "iPhone", "Samsung"]);
    expect(summary.data[0][0]?.value).toBe("Stock DropZone · Smartphones au 17/12/2026");
    expect(texts(summary.data[2])).toEqual(["Marque", "Variantes", "Appareils", "Valeur à la vente (DA)"]);
    expect(texts(summary.data[3])).toEqual(["iPhone", 2, 3, 270_000]);
    expect(texts(summary.data.at(-1)!)).toEqual(["Total", 3, 4, 370_000]);
    expect(apple.data[0][0]?.value).toBe("Stock DropZone · Smartphones · iPhone · iPhone 15 · iPhone 15 Pro au 17/12/2026");
    // Titre, choix, en-têtes, puis la bande « Neufs », la ligne, le sous-total, la bande « Occasions »…
    expect(apple.data.slice(3).map((row) => row[0]?.value)).toEqual(["iPhone 15 · Neufs", "iPhone", "Sous-total iPhone 15 · Neufs", "iPhone 15 · Occasions", "iPhone", "Sous-total iPhone 15 · Occasions", "Total iPhone"]);
    expect(texts(apple.data[4]).slice(3, 6)).toEqual(["128 Go", "Neuf", "—"]);
    expect(texts(apple.data[7])[5]).toBe("Note 9/10\nBatterie 88 %");
  });

  it("ajoute l'achat et la marge seulement si on les demande", () => {
    const [summary, apple] = stockWorkbook({ ...input, withPurchase: true });
    expect(texts(summary.data[2]).slice(4)).toEqual(["Valeur d'achat (DA)", "Marge (DA)"]);
    expect(texts(apple.data[4]).slice(11, 13)).toEqual([80_000, 40_000]);
    expect(texts(summary.data.at(-1)!)[0]).toMatch(/sans prix d'achat/);
  });

  it("nomme les onglets comme Excel l'accepte", () => {
    const taken = new Set<string>();
    expect(sheetName("Coques / Verres", taken)).toBe("Coques Verres");
    expect(sheetName("Coques / Verres", taken)).toBe("Coques Verres 2");
  });
});

describe("stockSheet", () => {
  it("titre daté, résumé, puis un tableau par partie avec son sous-total", () => {
    const sheet = stockSheet(input);
    expect(sheet.title).toBe("Stock DropZone · Smartphones au 17/12/2026");
    expect(sheet.subtitle.replace(/\s/g, " ")).toBe("4 appareils · 3 variantes · valeur à la vente 370 000 DA");
    expect(sheet.blocks.map((block) => block.title)).toEqual(["Résumé", "Marque : iPhone", "Marque : Samsung"]);
    expect(sheet.blocks[1].tables.map((table) => [table.title, table.foot?.[6]])).toEqual([
      ["iPhone 15 · Neufs", "2"],
      ["iPhone 15 · Occasions", "1"],
    ]);
  });

  it("dit quand rien ne correspond", () => {
    expect(stockSheet({ ...input, filters: { ...filters, conditions: [] } }).blocks[0].empty).toMatch(/Aucun produit/);
  });
});
