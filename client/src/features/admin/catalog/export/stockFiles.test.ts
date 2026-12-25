import { describe, expect, it } from "vitest";
import { product, variant } from "./fixtures";
import { sheetName, stockWorkbook } from "./stockExcel";
import { stockSheet } from "./stockSheet";
import type { Filters } from "./stockExport";
import { stockDocument } from "./stockTables";

const products = [
  product({
    variants: [
      variant({ price: 100_000, stock: 2, purchasePrice: 80_000, options: { Couleur: "Noir", Stockage: "128 Go" } }),
      variant({
        id: 2,
        reference: "SMART0002",
        condition: "refurbished",
        grade: 9,
        batteryHealth: 88,
        withBox: false,
        replacedParts: ["Écran", "Batterie"],
        compatibleParts: ["Écran"],
        defects: ["Rayure légère"],
        serialNumber: "356789012345678",
        origin: "Europe",
        price: 70_000,
        stock: 1,
      }),
    ],
  }),
  product({ id: 2, name: "Galaxy S24", brand: { id: 2, name: "Samsung" }, series: { id: 2, name: "Galaxy S" }, model: { id: 2, name: "Galaxy S24" }, variants: [variant({ id: 4, reference: "SMART0004" })] }),
];
const filters: Filters = { categories: ["Smartphones"], hidden: [], conditions: ["new", "refurbished"], stock: ["in"], statuses: ["published"] };
const input = { products, filters, sortBy: "name" as const, withPurchase: false, day: "2026-12-17" };
// Le titre vient après la place du logo.
const titleOf = (sheet: { data: ({ value?: unknown } | null)[][] }) => sheet.data[0].find((cell) => cell?.value)?.value;
const texts = (row: ({ value?: unknown } | null)[]) => row.map((cell) => cell?.value ?? "");

describe("stockDocument", () => {
  it("un résumé, puis une page par paquet : les neufs d'abord, les occasions ensuite", () => {
    const document = stockDocument(input);
    expect(document.pages.map((page) => page.name)).toEqual(["Résumé", "iPhone neufs", "Samsung neufs", "iPhone occasions"]);
    expect(document.pages[0].tables.map((table) => [table.title, table.rows.at(-1)?.cells.slice(0, 2)])).toEqual([
      ["Neufs", ["Total neufs", 3]],
      ["Occasions", ["Total occasions", 1]],
      ["Neufs et occasions", ["Total neufs et occasions", 4]],
    ]);
  });

  it("toute la fiche d'une occasion, une information par colonne, la référence d'abord", () => {
    const [table] = stockDocument(input).pages[3].tables;
    const line = table.rows[1];
    const value = (head: string) => line.cells[table.columns.findIndex((column) => column.head === head)];
    expect(table.columns.map((column) => column.head)).toEqual([
      "Référence",
      "Produit",
      "Pays d'origine",
      "État",
      "Note",
      "Batterie",
      "Boîte",
      "Pièces changées",
      "Défauts visibles",
      "IMEI / N° de série",
      "Prix (DA)",
      "Stock",
      "Valeur (DA)",
      "En ligne",
    ]);
    expect([value("Référence"), value("Note"), value("Batterie"), value("Boîte"), value("Pièces changées"), value("Défauts visibles"), value("IMEI / N° de série")]).toEqual([
      "SMART0002",
      "9/10",
      "88 %",
      "Sans",
      "Écran (compatible), Batterie (d'origine)",
      "Rayure légère",
      "356789012345678",
    ]);
    expect(value("Pays d'origine")).toBe("Europe");
  });

  it("un neuf : ses caractéristiques en colonnes, pas de colonne d'occasion vide", () => {
    const [table] = stockDocument(input).pages[1].tables;
    expect(table.columns.map((column) => column.head).slice(0, 6)).toEqual(["Référence", "Produit", "Stockage", "Couleur", "État", "Prix (DA)"]);
    expect(table.rows.map((row) => [row.style, row.cells[0]])).toEqual([
      ["band", "iPhone 15"],
      ["line", "SMART0001"],
      ["subtotal", "Sous-total iPhone 15"],
      ["total", "Total iPhone neufs"],
    ]);
  });

  it("un seul modèle : écrit une fois, sans partie du même nom ni sous-total", () => {
    const one = stockDocument({ ...input, filters: { ...filters, hidden: ["Smartphones|Samsung"] } });
    expect(one.pages[0].tables[0].rows.map((row) => [row.style, row.cells[0]])).toEqual([
      ["line", "iPhone 15 Pro"],
      ["total", "Total neufs"],
    ]);
    expect(one.pages[1].tables[0].rows.map((row) => [row.style, row.cells[0]])).toEqual([
      ["line", "SMART0001"],
      ["total", "Total iPhone 15 Pro neufs"],
    ]);
  });

  it("ajoute l'achat et la marge quand le code est saisi, vides quand l'achat est inconnu", () => {
    const document = stockDocument({ ...input, withPurchase: true });
    const [table] = document.pages[1].tables;
    const at = (head: string) => table.columns.findIndex((column) => column.head === head);
    expect([table.rows[1].cells[at("Prix d'achat (DA)")], table.rows[1].cells[at("Marge du stock (DA)")]]).toEqual([80_000, 40_000]);
    expect(document.pages[0].tables[1].rows.at(-1)?.cells.slice(3)).toEqual([null, null]);
  });
});

describe("Excel et PDF : les mêmes tableaux", () => {
  it("l'Excel : un onglet par page, titre, choix, en-têtes puis les lignes", () => {
    const [summary, apple] = stockWorkbook(input);
    expect(summary.sheet).toBe("Résumé");
    expect(titleOf(summary)).toBe("Stock DropZone · Smartphones au 17/12/2026");
    expect(titleOf(apple)).toBe("Stock DropZone · Smartphones · iPhone · iPhone 15 · iPhone 15 Pro · Neufs au 17/12/2026");
    expect(texts(apple.data[2]).slice(0, 4)).toEqual(["Référence", "Produit", "Stockage", "Couleur"]);
    expect(apple.data[3][0]).toMatchObject({ value: "iPhone 15", columnSpan: apple.columns.length });
    expect(texts(apple.data[4]).slice(0, 4)).toEqual(["SMART0001", "iPhone 15 Pro", "128 Go", "Noir"]);
  });

  it("le PDF : les mêmes colonnes et les mêmes lignes que l'Excel", () => {
    const sheet = stockSheet(input);
    const sheets = stockWorkbook(input);
    expect(sheet.blocks.map((block) => block.title)).toEqual(["Résumé", ...sheets.slice(1).map((one) => String(titleOf(one)))]);
    const pdf = sheet.blocks[3].tables[0];
    const excel = sheets[3];
    expect(pdf.head).toEqual(texts(excel.data[2]));
    expect(pdf.rows.map((row) => row[0])).toEqual(excel.data.slice(3).map((row) => String(row[0]?.value ?? "")));
    expect(pdf.boldRows).toEqual([0, 2, 3]);
  });

  it("l'Excel : bleu pour les neufs, rouge pour les occasions, un défaut signalé", () => {
    const sheets = stockWorkbook(input);
    const heads = (index: number) => sheets[index].data[2][0]?.backgroundColor;
    expect(heads(1)).not.toBe(heads(3));
    const used = sheets[3].data;
    const at = texts(used[2]).indexOf("Défauts visibles");
    expect(used[4][at]).toMatchObject({ value: "Rayure légère", backgroundColor: "#FDE9ED" });
  });

  it("dit quand rien ne correspond", () => {
    const sheet = stockSheet({ ...input, filters: { ...filters, categories: [] } });
    expect(sheet.blocks[0].empty).toBe("Aucun produit ne correspond aux choix.");
  });
});

describe("sheetName", () => {
  it("retire les caractères refusés, coupe à 31 et évite les doublons", () => {
    const taken = new Set<string>();
    expect(sheetName("Chargeurs / Câbles", taken)).toBe("Chargeurs Câbles");
    expect(sheetName("Chargeurs / Câbles", taken)).toBe("Chargeurs Câbles 2");
    expect(sheetName("x".repeat(40), taken)).toHaveLength(31);
  });
});
