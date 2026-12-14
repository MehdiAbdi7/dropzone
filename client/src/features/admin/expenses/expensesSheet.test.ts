import { describe, expect, it } from "vitest";
import type { Expense, ExpensesPeriod } from "@/features/admin/api/expensesApi";
import { buildHistoryPdf } from "@/features/admin/history/historyPdf";
import { formatPrice } from "@/lib/format";
import { expensesSheet } from "./expensesSheet";

const expense = (over: Partial<Expense>): Expense => ({
  id: 1,
  categoryId: 1,
  categoryName: "Loyer",
  isGoods: false,
  description: "Loyer de décembre",
  amount: 60000,
  spentOn: "2026-12-01",
  note: null,
  chargePeriod: null,
  createdAt: "2026-12-01T09:00:00Z",
  voidedAt: null,
  voidReason: null,
  voidedByName: null,
  changes: [],
  ...over,
});

const data = (expenses: Expense[], total = 568000): ExpensesPeriod => ({
  from: "2026-12-01",
  to: "2026-12-31",
  counted: 68000,
  shares: [],
  expenses,
  totals: {
    total,
    operating: 68000,
    stock: 500000,
    byCategory: [
      { categoryId: 3, name: "Achat PC", isGoods: true, total: 500000, count: 1 },
      { categoryId: 1, name: "Loyer", isGoods: false, total: 68000, count: 2 },
    ],
  },
});

const input = { subtitle: "Décembre 2026", profit: 250000, showAmounts: true };

describe("expensesSheet", () => {
  it("le bilan donne le bénéfice avant charges, les charges et le bénéfice net, avec les achats à part", () => {
    const sheet = expensesSheet({ ...input, sections: ["summary"], data: data([expense({})]) });
    const rows = sheet.blocks[0].tables[0].rows;
    expect(rows).toContainEqual(["Bénéfice avant charges", formatPrice(250000)]);
    expect(rows).toContainEqual(["Charges de la période (fixes réparties)", formatPrice(68000)]);
    expect(rows).toContainEqual(["Bénéfice net après charges", formatPrice(182000)]);
    expect(rows).toContainEqual(["Achats de marchandise (pas dans le bénéfice net)", formatPrice(500000)]);
    expect(sheet.blocks[0].tables[1].rows[0]).toEqual(["Achat PC", "Achat de marchandise", "1", formatPrice(500000)]);
  });

  it("la liste ne garde pas les dépenses annulées et totalise les autres", () => {
    const sheet = expensesSheet({
      ...input,
      sections: ["list"],
      data: data([expense({ id: 1, amount: 60000 }), expense({ id: 2, amount: 9999, voidedAt: "2026-12-02T10:00:00Z", voidReason: "Doublon" })], 60000),
    });
    const table = sheet.blocks[0].tables[0];
    expect(table.rows).toHaveLength(1);
    expect(table.foot).toEqual(["Total", "", "", formatPrice(60000)]);
    expect(sheet.blocks[0].notes).toEqual(["1 dépense annulée, non comptée."]);
  });

  it("les corrections et annulations sont listées avec qui et quoi", () => {
    const voided = expense({
      id: 2,
      voidedAt: "2026-12-02T10:00:00Z",
      changes: [{ id: 1, createdAt: "2026-12-02T10:00:00Z", kind: "voided", summary: "Annulée : Doublon", userName: "Mehdi A" }],
    });
    const sheet = expensesSheet({ ...input, sections: ["changes"], data: data([voided]) });
    expect(sheet.blocks[0].tables[0].rows[0][1]).toBe("Mehdi A");
    expect(sheet.blocks[0].tables[0].rows[0][2]).toContain("Annulée : Doublon");
  });

  it("sans le code des prix d'achat, aucun montant n'est imprimé", () => {
    const sheet = expensesSheet({ ...input, showAmounts: false, sections: ["summary", "list"], data: data([expense({})]) });
    expect(sheet.notes).toEqual(["Montants non imprimés : le code des prix d'achat n'a pas été saisi."]);
    expect(JSON.stringify(sheet.blocks)).not.toContain(formatPrice(60000));
  });

  it("sans le code, une correction ne dit pas ses montants", () => {
    const edited = expense({ changes: [{ id: 1, createdAt: "2026-12-02T10:00:00Z", kind: "edited", summary: "Corrigée : montant 5 000 DA → 6 000 DA", userName: "Mehdi A" }] });
    const hidden = expensesSheet({ ...input, showAmounts: false, sections: ["changes"], data: data([edited]) });
    expect(JSON.stringify(hidden.blocks)).not.toContain("5 000");
    const shown = expensesSheet({ ...input, sections: ["changes"], data: data([edited]) });
    expect(JSON.stringify(shown.blocks)).toContain("5 000");
  });

  it("la même feuille se met en PDF, comme celle de l'Historique", () => {
    const sheet = expensesSheet({ ...input, sections: ["summary", "list", "changes"], data: data([expense({})], 60000) });
    expect(buildHistoryPdf(sheet).getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it("les parties suivent un ordre fixe, quel que soit l'ordre des cases", () => {
    const sheet = expensesSheet({ ...input, sections: ["changes", "summary"], data: data([]) });
    expect(sheet.blocks.map((block) => block.title)).toEqual(["Bilan des dépenses", "Corrections et annulations"]);
  });
});
