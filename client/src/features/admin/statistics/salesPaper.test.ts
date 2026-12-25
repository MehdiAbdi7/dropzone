import { describe, expect, it } from "vitest";
import { paperTable } from "./salesPaper";
import type { SalesPage } from "./salesTables";

const col = (head: string, extra: object = {}) => ({ group: "G", head, width: 10, kind: "text" as const, ...extra });
const page: SalesPage = {
  name: "Occasions",
  accent: "refurbished",
  headline: "",
  notes: [],
  columns: [
    col("Date", { kind: "date" }),
    col("Client"),
    col("Téléphone"),
    col("Produit"),
    col("État"),
    col("Batterie"),
    col("Défauts visibles", { tone: "alert" }),
    col("Pièces changées", { tone: "alert" }),
    col("Total", { kind: "money" }),
    col("Bénéfice", { kind: "money", tone: "gain" }),
  ],
  rows: [[new Date("2026-12-23T00:00:00Z"), "Lina", "0555", "iPhone 15", "Occasion", "88 %", "Rayure", "Aucune", 150000, -2000]],
  total: ["TOTAL", null, null, null, null, null, null, null, 150000, -2000],
};

describe("paperTable", () => {
  const table = paperTable(page);
  const [row] = table.rows;

  it("réunit le client et son téléphone, et ne garde que les colonnes présentes", () => {
    expect(table.columns.map(({ head }) => head)).toEqual(["Date", "Client", "Produit", "Total", "Bénéfice"]);
    expect(row.cells[0][0].text).toBe("23/12/2026");
    expect(row.cells[1].map(({ text }) => text)).toEqual(["Lina", "0555"]);
    expect(table.columns.reduce((sum, { width }) => sum + width, 0)).toBeCloseTo(100);
  });

  it("écrit tout le reste de la fiche dessous, et ne signale que les vrais défauts", () => {
    expect(row.details).toEqual([
      { label: "Batterie", text: "88 %", alert: false },
      { label: "Défauts visibles", text: "Rayure", alert: true },
      { label: "Pièces changées", text: "Aucune", alert: false },
    ]);
  });

  it("garde les totaux sous leur colonne et marque une perte", () => {
    expect(table.total?.[0]).toBe("TOTAL");
    expect(table.total?.[1]).toBe("");
    expect(table.total?.[3]).toMatch(/150\s000/);
    expect(row.cells[4][0].loss).toBe(true);
  });
});
