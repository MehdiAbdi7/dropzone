import { describe, expect, it } from "vitest";
import type { StatLine } from "@/features/admin/api/statisticsApi";
import { byWeekday, change, groupLines, previousRange, statRange, trend } from "./statisticsView";

const line = (over: Partial<StatLine>): StatLine => ({
  category: "Smartphones",
  brand: "iPhone",
  series: "iPhone 15",
  model: "iPhone 15",
  name: "iPhone 15",
  condition: "new",
  units: 1,
  revenue: 100,
  profit: 10,
  unknownCostUnits: 0,
  orderIds: [1],
  ...over,
});

describe("statRange", () => {
  it("donne les jours inclus de chaque période", () => {
    expect(statRange("today", "2026-12-16")).toEqual({ from: "2026-12-16", to: "2026-12-16" });
    expect(statRange("week", "2026-12-03")).toEqual({ from: "2026-11-27", to: "2026-12-03" });
    expect(statRange("month", "2026-12-16")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(statRange("year", "2026-12-16")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  it("remet des dates libres dans l'ordre", () => {
    expect(statRange("custom", "2026-12-16", { from: "2026-12-10", to: "2026-12-01" })).toEqual({ from: "2026-12-01", to: "2026-12-10" });
  });
});

describe("groupLines", () => {
  it("additionne par marque, sans compter une commande deux fois, la plus vendue en premier", () => {
    const rows = groupLines(
      [
        line({ brand: "Samsung", name: "S24", units: 2, revenue: 500, orderIds: [3] }),
        line({ units: 1, orderIds: [1] }),
        line({ name: "iPhone 14", model: "iPhone 14", units: 3, revenue: 250, orderIds: [1, 2] }),
      ],
      "brand",
    );
    expect(rows.map((row) => [row.label, row.units, row.revenue, row.orders])).toEqual([
      ["iPhone", 4, 350, 2],
      ["Samsung", 2, 500, 1],
    ]);
  });

  it("ne mélange pas la même marque de deux catégories", () => {
    const rows = groupLines([line({ brand: "Samsung" }), line({ brand: "Samsung", category: "Tablettes" })], "brand");
    expect(rows.map((row) => row.detail)).toEqual(["Smartphones", "Tablettes"]);
  });

  it("nomme par l'article un produit sans marque ni modèle", () => {
    const orphan = line({ category: null, brand: null, series: null, model: null, name: "Câble USB-C" });
    for (const level of ["brand", "series", "model"] as const) {
      expect(groupLines([orphan], level)[0].label).toBe("Câble USB-C");
    }
    expect(groupLines([orphan], "category")[0].label).toBe("Hors catalogue");
  });
});

describe("les graphiques", () => {
  it("compare à la période d'avant, de même durée", () => {
    expect(previousRange("today", { from: "2026-12-01", to: "2026-12-01" })).toEqual({ from: "2026-11-30", to: "2026-11-30" });
    expect(previousRange("week", { from: "2026-12-10", to: "2026-12-16" })).toEqual({ from: "2026-12-03", to: "2026-12-09" });
    expect(previousRange("month", { from: "2026-12-01", to: "2026-12-31" })).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(previousRange("year", { from: "2026-01-01", to: "2026-12-31" })).toEqual({ from: "2025-01-01", to: "2025-12-31" });
    expect(change(150, 100)).toBe(50);
    expect(change(10, 0)).toBeNull();
  });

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

  it("commence la semaine le samedi", () => {
    // Le 12/12/2026 est un samedi.
    const days = byWeekday([{ date: "2026-12-12", amount: 10 }, { date: "2026-12-18", amount: 5 }]);
    expect(days[0]).toEqual({ label: "Sam", count: 1, amount: 10 });
    expect(days[6]).toEqual({ label: "Ven", count: 1, amount: 5 });
  });
});
