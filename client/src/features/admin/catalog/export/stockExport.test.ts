import { stockDocument } from "./stockTables";
import { describe, expect, it } from "vitest";
import { product, variant } from "./fixtures";
import { arrange, choicesOf, exportLines, exportTitle, filtersText, startFilters, totalsOf, type Filters } from "./stockExport";

const phone = (id: number, name: string, brand: string, series: string, over = {}) =>
  product({ id, name, brand: { id, name: brand }, series: { id, name: series }, model: { id, name }, ...over });
const products = [
  phone(1, "iPhone 15 Pro", "Apple", "iPhone 15", {
    variants: [
      variant({ id: 1, price: 200_000, stock: 2, options: { Stockage: "128 Go" } }),
      variant({ id: 2, price: 150_000, stock: 1, condition: "refurbished", grade: 9, batteryHealth: 88 }),
      variant({ id: 3, price: 250_000, stock: 0 }),
    ],
  }),
  phone(2, "iPhone 14", "Apple", "iPhone 14", { variants: [variant({ id: 4, price: 120_000, stock: 5, status: "draft" })] }),
  phone(3, "Galaxy S24", "Samsung", "Galaxy S", { variants: [variant({ id: 5, price: 180_000, stock: 3 })] }),
  product({ id: 4, name: "Chargeur 20 W", category: { id: 2, name: "Accessoires" }, brand: { id: 9, name: "Chargeurs" }, maker: "Anker", series: null, model: null, variants: [variant({ id: 6, price: 3_000, stock: 10 })] }),
];
const all: Filters = { categories: ["Accessoires", "Smartphones"], hidden: [], conditions: ["new", "refurbished"], stock: ["in", "out"], statuses: ["published", "draft"] };
const ids = (lines: { variant: { id: number } }[]) => lines.map((line) => line.variant.id);

describe("startFilters", () => {
  it("part de ce que la page regardait, en stock et en ligne seulement", () => {
    expect(startFilters(products, {})).toEqual({ ...all, stock: ["in"], statuses: ["published"] });
    expect(startFilters(products, { brandId: 3 })).toMatchObject({ categories: ["Smartphones"], hidden: ["Smartphones|Apple"] });
    expect(startFilters(products, { seriesId: 1 })).toMatchObject({ categories: ["Smartphones"], hidden: ["Smartphones|Samsung", "Smartphones|Apple|iPhone 14"] });
  });
});

describe("exportLines", () => {
  it("garde ce qui est coché : catégories, marques, état, stock, statut", () => {
    expect(ids(exportLines(products, startFilters(products, {})))).toEqual([1, 2, 5, 6]);
    expect(ids(exportLines(products, { ...all, categories: ["Smartphones"], hidden: ["Smartphones|Apple"] }))).toEqual([5]);
    expect(ids(exportLines(products, { ...all, conditions: ["refurbished"] }))).toEqual([2]);
    expect(ids(exportLines(products, { ...all, stock: ["out"] }))).toEqual([3]);
  });
});

describe("choicesOf", () => {
  it("propose les marques des seules catégories cochées", () => {
    const choices = choicesOf(products, { ...all, categories: ["Smartphones"], hidden: ["Smartphones|Samsung", "Smartphones|Apple|iPhone 14"] });
    expect(choices.brands.map((item) => item.label)).toEqual(["Apple", "Samsung"]);
    expect(choices.series.map((item) => item.label)).toEqual(["iPhone 14", "iPhone 15"]);
    expect(choices.models).toEqual([{ key: "Smartphones|Apple|iPhone 15|iPhone 15 Pro", label: "iPhone 15 Pro", parent: "Apple · iPhone 15" }]);
  });
});

// Ce que montre le rangement : pour chaque état, ses paquets et leurs parties.
const shape = (lines: Parameters<typeof arrange>[0]) =>
  arrange(lines, "name").sections.map((section) => [section.label, section.groups.map((group) => [group.title, group.parts.map((part) => part.title)])]);

describe("arrange", () => {
  it("les neufs d'abord, puis les occasions, à part ; plusieurs catégories : un paquet par catégorie", () => {
    expect(arrange(exportLines(products, all), "name").level).toBe("category");
    expect(shape(exportLines(products, all))).toEqual([
      [
        "Neufs",
        [
          ["Accessoires", ["Chargeurs · Anker"]],
          ["Smartphones", ["Apple · iPhone 14", "Apple · iPhone 15", "Samsung · Galaxy S"]],
        ],
      ],
      ["Occasions", [["Smartphones", ["Apple · iPhone 15"]]]],
    ]);
  });

  it("une seule catégorie : par marque ; une seule marque : par série ; une seule série : par modèle", () => {
    expect(arrange(exportLines(products, { ...all, categories: ["Smartphones"] }), "name").level).toBe("brand");
    const apple = exportLines(products, { ...all, categories: ["Smartphones"], hidden: ["Smartphones|Samsung"] });
    expect(arrange(apple, "name").level).toBe("series");
    expect(shape(apple)).toEqual([
      ["Neufs", [["iPhone 14", ["iPhone 14"]], ["iPhone 15", ["iPhone 15 Pro"]]]],
      ["Occasions", [["iPhone 15", ["iPhone 15 Pro"]]]],
    ]);
    const oneModel = exportLines(products, { ...all, categories: ["Smartphones"], hidden: ["Smartphones|Samsung", "Smartphones|Apple|iPhone 14"] });
    expect(arrange(oneModel, "name").level).toBe("model");
    expect(shape(oneModel)).toEqual([
      ["Neufs", [["iPhone 15 Pro", ["iPhone 15 Pro"]]]],
      ["Occasions", [["iPhone 15 Pro", ["iPhone 15 Pro"]]]],
    ]);
  });

  it("n'a qu'une section quand un seul état est coché", () => {
    expect(shape(exportLines(products, { ...all, conditions: ["refurbished"] })).map(([label]) => label)).toEqual(["Occasions"]);
  });

  it("suit l'ordre choisi dans chaque partie", () => {
    const apple15 = exportLines(products, { ...all, categories: ["Smartphones"], hidden: ["Smartphones|Samsung", "Smartphones|Apple|iPhone 14"], conditions: ["new"] });
    expect(ids(arrange(apple15, "priceDown").sections[0].groups[0].parts[0].lines)).toEqual([3, 1]);
    expect(ids(arrange(apple15, "stock").sections[0].groups[0].parts[0].lines)).toEqual([1, 3]);
  });
});

describe("totalsOf", () => {
  it("compte les appareils, la valeur, et l'achat des seules variantes qui en ont un", () => {
    const lines = exportLines([product({ variants: [variant({ price: 100, stock: 2, purchasePrice: 80 }), variant({ id: 2, price: 50, stock: 1 })] })], all);
    expect(totalsOf(lines)).toEqual({ variants: 2, units: 3, sale: 250, cost: 160, margin: 40, unknown: 1 });
  });
});

describe("textes", () => {
  it("titre : jusqu'au modèle quand il n'y en a qu'un", () => {
    const filters = { ...all, categories: ["Smartphones"], hidden: ["Smartphones|Samsung", "Smartphones|Apple|iPhone 14"] };
    expect(exportTitle(exportLines(products, filters), "2026-12-17")).toBe("Stock DropZone · Smartphones · Apple · iPhone 15 · iPhone 15 Pro au 17/12/2026");
  });

  it("titre : ce que contient la fiche et sa date ; puis les choix faits", () => {
    const filters = { ...all, categories: ["Smartphones"], hidden: ["Smartphones|Samsung"], conditions: ["new" as const] };
    expect(exportTitle(exportLines(products, filters), "2026-12-17")).toBe("Stock DropZone · Smartphones · Apple · Neufs au 17/12/2026");
    expect(filtersText(products, filters, "priceDown")).toBe(
      "Catégories : Smartphones · Marques : Apple · Séries : toutes · Modèles : tous · État : neuf · En stock et épuisés · En ligne et brouillons · Ordre : du plus cher au moins cher",
    );
  });
});

describe("les références de l'export", () => {
  it("écrit une référence par appareil en stock, l'une sous l'autre", () => {
    const products = [product({ variants: [variant({ stock: 3, references: ["A", "B", "C"] })] })];
    const { pages } = stockDocument({ products, filters: startFilters(products, {}), sortBy: "name", withPurchase: false, day: "2026-12-27" });
    expect(pages[1].tables[0].rows[0].cells[0]).toBe("A\nB\nC");
  });
});
