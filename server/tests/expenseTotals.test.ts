import { describe, expect, it } from "vitest";
import { expenseTotals, type ExpenseRow } from "../src/modules/expenses/expenseTotals.js";

// Les totaux des dépenses (06/12) : ce qui est sorti de la caisse du magasin, ce qui compte dans le bénéfice net
// (les charges de fonctionnement), et ce qui n'y compte pas (les achats de marchandise, déjà retranchés à la vente).
const row = (over: Partial<ExpenseRow>): ExpenseRow => ({
  amount: 1000,
  categoryId: 1,
  categoryName: "Loyer",
  isGoods: false,
  voided: false,
  ...over,
});

describe("expenseTotals", () => {
  it("sépare les charges de fonctionnement des achats de marchandise", () => {
    const totals = expenseTotals([
      row({ amount: 60000, categoryId: 1, categoryName: "Loyer" }),
      row({ amount: 8000, categoryId: 2, categoryName: "Électricité" }),
      row({ amount: 500000, categoryId: 3, categoryName: "Achat PC", isGoods: true }),
    ]);
    expect(totals.total).toBe(568000);
    expect(totals.operating).toBe(68000);
    expect(totals.stock).toBe(500000);
  });

  it("ne compte jamais une dépense annulée", () => {
    const totals = expenseTotals([row({ amount: 60000 }), row({ amount: 99999, voided: true })]);
    expect(totals).toMatchObject({ total: 60000, operating: 60000, stock: 0 });
    expect(totals.byCategory[0]).toMatchObject({ total: 60000, count: 1 });
  });

  it("cumule par catégorie, la plus grosse d'abord", () => {
    const totals = expenseTotals([
      row({ amount: 2000, categoryId: 2, categoryName: "Électricité" }),
      row({ amount: 60000, categoryId: 1, categoryName: "Loyer" }),
      row({ amount: 3000, categoryId: 2, categoryName: "Électricité" }),
    ]);
    expect(totals.byCategory).toEqual([
      { categoryId: 1, name: "Loyer", isGoods: false, total: 60000, count: 1 },
      { categoryId: 2, name: "Électricité", isGoods: false, total: 5000, count: 2 },
    ]);
  });

  it("rend des zéros quand il n'y a rien", () => {
    expect(expenseTotals([])).toEqual({ total: 0, operating: 0, stock: 0, byCategory: [] });
  });
});
