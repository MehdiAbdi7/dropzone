import { describe, expect, it } from "vitest";
import type { History } from "@/features/admin/api/historyApi";
import type { StatLine } from "@/features/admin/api/statisticsApi";
import { bestPoint, choicesAt, hourly, inPath, onlineRows, rankLevel, rankLines, trend } from "./statisticsView";

const line = (over: Partial<StatLine>): StatLine => ({
  category: "Smartphones",
  brand: "iPhone",
  series: "iPhone 15",
  model: "iPhone 15",
  name: "iPhone 15",
  options: null,
  condition: "new",
  units: 1,
  revenue: 100,
  profit: 10,
  unknownCostUnits: 0,
  orderIds: [1],
  ...over,
});

describe("rankLines", () => {
  it("additionne par marque, sans compter une commande deux fois, la plus vendue en premier", () => {
    const rows = rankLines(
      [
        line({ brand: "Samsung", name: "S24", units: 2, revenue: 500, orderIds: [3] }),
        line({ units: 1, orderIds: [1] }),
        line({ name: "iPhone 14", model: "iPhone 14", units: 3, revenue: 250, orderIds: [1, 2] }),
      ],
      "brand",
    );
    expect(rows.map((row) => [row.label, row.units, row.revenue, row.orderIds.length])).toEqual([
      ["iPhone", 4, 350, 2],
      ["Samsung", 2, 500, 1],
    ]);
  });

  it("ne mélange pas la même marque de deux catégories", () => {
    const rows = rankLines([line({ brand: "Samsung" }), line({ brand: "Samsung", category: "Tablettes" })], "brand");
    expect(rows.map((row) => row.detail)).toEqual(["Smartphones", "Tablettes"]);
  });

  it("nomme par l'article un produit sans marque ni modèle", () => {
    const orphan = line({ category: null, brand: null, series: null, model: null, name: "Câble USB-C" });
    for (const level of ["brand", "series", "model"] as const) {
      expect(rankLines([orphan], level)[0].label).toBe("Câble USB-C");
    }
    expect(rankLines([orphan], "category")[0].label).toBe("Hors catalogue");
  });
});

describe("les graphiques", () => {
  it("donne un point par jour, ou par mois sur une longue période", () => {
    const sales = [{ date: "2026-12-02", amount: 100 }, { date: "2026-12-02", amount: 50 }];
    expect(trend(sales, { from: "2026-12-01", to: "2026-12-03" }).map((point) => [point.label, point.amount, point.count])).toEqual([
      ["1", 0, 0],
      ["2", 150, 2],
      ["3", 0, 0],
    ]);
    const year = trend(sales, { from: "2026-01-01", to: "2026-12-31" });
    expect(year).toHaveLength(12);
    expect(year[11].amount).toBe(150);
  });
});

describe("le tri du classement", () => {
  it("trie par quantité, par montant ou par bénéfice, et sépare les variantes", () => {
    const lines = [
      line({ options: { Stockage: "128 Go" }, units: 3, revenue: 300, profit: 10 }),
      line({ options: { Stockage: "256 Go" }, units: 1, revenue: 500, profit: 90 }),
    ];
    const first = (sort: "units" | "revenue" | "profit") => rankLines(lines, "variant", sort)[0].label;
    expect([first("units"), first("revenue"), first("profit")]).toEqual(["iPhone 15 · 128 Go · Neuf", "iPhone 15 · 256 Go · Neuf", "iPhone 15 · 256 Go · Neuf"]);
  });
});

describe("hourly", () => {
  it("range les ventes à l'heure d'Alger, de 9h à 20h au moins, et trouve le meilleur moment", () => {
    // 13:20 UTC = 14:20 à Alger ; 21:05 UTC = 22:05 à Alger, ce qui élargit la journée jusqu'à 22h.
    const points = hourly([
      { saleAt: "2026-12-16T13:20:00.000Z", total: 100_000 },
      { saleAt: "2026-12-16T13:50:00.000Z", total: 50_000 },
      { saleAt: "2026-12-16T21:05:00.000Z", total: 20_000 },
      { saleAt: null, total: 999 },
    ]);
    expect(points[0].label).toBe("9h");
    expect(points.at(-1)?.label).toBe("22h");
    expect(points.find((point) => point.label === "14h")).toMatchObject({ amount: 150_000, count: 2, full: "De 14h à 15h" });
    expect(bestPoint(points)?.label).toBe("14h");
    expect(bestPoint(hourly([]))).toBeNull();
  });
});

describe("le chemin du classement (16/12)", () => {
  const lines = [
    line({ brand: "Apple", series: "iPhone 15", model: "iPhone 15 Pro", units: 3 }),
    line({ brand: "Apple", series: "iPhone 13", model: "iPhone 13", units: 1, condition: "refurbished" }),
    line({ brand: "Samsung", series: "Galaxy S", model: "Galaxy S24", units: 2 }),
    line({ category: "Ordinateurs portables", brand: "HP", series: "EliteBook", model: "EliteBook 840", units: 5 }),
  ];

  it("classe le niveau sous le dernier choisi", () => {
    expect(rankLevel({})).toBe("category");
    expect(rankLevel({ category: "Smartphones" })).toBe("brand");
    expect(rankLevel({ category: "Smartphones", brand: "Apple" })).toBe("series");
    expect(rankLevel({ category: "Smartphones", brand: "Apple", series: "iPhone 15", model: "iPhone 15 Pro" })).toBe("variant");
  });

  it("ne mélange pas les téléphones et les ordinateurs : Samsung contre Apple en smartphones seulement", () => {
    const phones = inPath(lines, { category: "Smartphones" });
    expect(rankLines(phones, "brand").map((row) => [row.label, row.units])).toEqual([
      ["Apple", 4],
      ["Samsung", 2],
    ]);
  });

  it("propose seulement ce qui s'est vendu sous le choix d'au-dessus, et suit l'état choisi", () => {
    expect(choicesAt(lines, { category: "Smartphones" }, "brand")).toEqual(["Apple", "Samsung"]);
    expect(choicesAt(lines, { category: "Smartphones", brand: "Apple" }, "series")).toEqual(["iPhone 13", "iPhone 15"]);
    expect(choicesAt(lines, { category: "Smartphones" }, "brand", "refurbished")).toEqual(["Apple"]);
    // Changer la catégorie ne garde pas une marque d'une autre catégorie dans les choix.
    expect(choicesAt(lines, { category: "Ordinateurs portables", brand: "Apple" }, "brand")).toEqual(["HP"]);
  });
});

describe("onlineRows", () => {
  const none = { pending: 0, cancelled: 0, lost: 0 };
  const steps = { ...none, toConfirm: 0, preparing: 0, shipped: 0, delivered: 0 };
  const channels = (delivery: number) => ({ delivery: { salesCount: delivery }, pickup: { salesCount: 0 } }) as unknown as History["channels"];
  const words = (rows: ReturnType<typeof onlineRows>) => rows.map(({ name, parts }) => [name, ...parts.filter(({ value }) => value > 0).map(({ label, value }) => `${value} ${label}`)]);

  it("dit « à confirmer » pour une commande que personne n'a encore appelée", () => {
    expect(words(onlineRows({ channels: channels(0) }, { delivery: { ...steps, pending: 1, toConfirm: 1 }, pickup: none }))).toEqual([["Livraisons", "1 à confirmer"]]);
  });

  it("range chaque livraison à son étape, dans l'ordre du circuit", () => {
    const delivery = { pending: 7, toConfirm: 1, preparing: 1, shipped: 2, delivered: 3, lost: 1, cancelled: 2 };
    expect(words(onlineRows({ channels: channels(4) }, { delivery, pickup: { ...none, pending: 1 } }))).toEqual([
      ["Livraisons", "1 à confirmer", "1 en préparation", "2 expédiées", "3 livrées, argent à encaisser", "4 encaissées", "1 retournée", "2 annulées"],
      ["Réservations", "1 en attente"],
    ]);
  });
});
