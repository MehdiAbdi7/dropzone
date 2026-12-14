import { describe, expect, it } from "vitest";
import type { FixedCharge } from "@/features/admin/api/expensesApi";
import { expensesHref, fixedBody, netProfit, overdueCharges, parseAmount, rhythmLabel } from "./expensesView";

describe("netProfit", () => {
  it("retranche les charges du bénéfice des ventes", () => {
    expect(netProfit(250000, 68000)).toBe(182000);
  });
  it("peut être négatif : le magasin a perdu de l'argent ce mois-là", () => {
    expect(netProfit(20000, 68000)).toBe(-48000);
  });
});

describe("parseAmount", () => {
  it("lit des dinars entiers, espaces permises", () => {
    expect(parseAmount("60 000")).toBe(60000);
    expect(parseAmount("8000")).toBe(8000);
  });
  it("refuse le vide, le zéro et ce qui n'est pas un nombre entier", () => {
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("12,5")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });
});

describe("rhythmLabel", () => {
  it("écrit le rythme comme on le dit", () => {
    expect(rhythmLabel(1, "month")).toBe("tous les mois");
    expect(rhythmLabel(6, "month")).toBe("tous les 6 mois");
    expect(rhythmLabel(1, "year")).toBe("tous les ans");
    expect(rhythmLabel(4, "year")).toBe("tous les 4 ans");
  });
});

describe("fixedBody", () => {
  const fields = { amount: "600 000", every: "6", unit: "month" as const, start: "2026-03-15" };
  it("une charge fixe envoie son montant, son rythme et sa première échéance", () => {
    expect(fixedBody("fixed", fields)).toEqual({ isGoods: false, fixedAmount: 600000, fixedPeriod: "month", fixedEvery: 6, fixedStart: "2026-03-15" });
  });
  it("une charge fixe incomplète est refusée avec une phrase", () => {
    expect(fixedBody("fixed", { ...fields, amount: "" })).toEqual(expect.any(String));
    expect(fixedBody("fixed", { ...fields, every: "0" })).toEqual(expect.any(String));
    expect(fixedBody("fixed", { ...fields, start: "" })).toEqual(expect.any(String));
  });
  it("un achat de marchandise et une charge ordinaire n'ont rien de fixe", () => {
    const none = { fixedAmount: null, fixedPeriod: null, fixedEvery: null, fixedStart: null };
    expect(fixedBody("goods", fields)).toEqual({ isGoods: true, ...none });
    expect(fixedBody("ordinary", fields)).toEqual({ isGoods: false, ...none });
  });
});

describe("overdueCharges", () => {
  const charge = (usualAmount: number, overdue: boolean): FixedCharge => ({ categoryId: usualAmount, name: "x", usualAmount, every: 1, unit: "month", nextDue: "2026-12-01", overdue, lastPayment: null });
  it("compte les charges en retard et leur montant", () => {
    expect(overdueCharges([charge(60000, true), charge(8000, false), charge(5000, true)])).toEqual({ count: 2, amount: 65000 });
    expect(overdueCharges([])).toEqual({ count: 0, amount: 0 });
  });
});

describe("expensesHref", () => {
  it("garde la période dans l'adresse", () => {
    expect(expensesHref({ kind: "month", anchor: "2026-12-10" })).toBe("/admin/depenses?p=month&d=2026-12-10");
  });
});
