import { describe, expect, it } from "vitest";
import type { FixedCharge } from "@/features/admin/api/expensesApi";
import { chargesProgress, expensesHref, fixedBody, monthOf, netProfit, parseAmount, periodUnit, yearOf } from "./expensesView";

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

describe("monthOf", () => {
  it("donne le mois d'un jour : 2026-12-10 → 2026-12", () => {
    expect(monthOf("2026-12-10")).toBe("2026-12");
  });
});

describe("yearOf et periodUnit", () => {
  it("donnent l'année d'un jour et disent si une période est un mois ou une année", () => {
    expect(yearOf("2026-12-10")).toBe("2026");
    expect(periodUnit("2026-12")).toBe("month");
    expect(periodUnit("2026")).toBe("year");
  });
});

describe("fixedBody", () => {
  it("une charge mensuelle ou annuelle envoie son montant ET sa périodicité", () => {
    expect(fixedBody("monthly", "60 000")).toEqual({ isGoods: false, fixedAmount: 60000, fixedPeriod: "month" });
    expect(fixedBody("yearly", "720000")).toEqual({ isGoods: false, fixedAmount: 720000, fixedPeriod: "year" });
  });
  it("une charge fixe sans montant est refusée avec une phrase", () => {
    expect(fixedBody("yearly", "")).toEqual(expect.any(String));
  });
  it("un achat de marchandise et une charge ordinaire n'ont ni montant ni périodicité", () => {
    expect(fixedBody("goods", "999")).toEqual({ isGoods: true, fixedAmount: null, fixedPeriod: null });
    expect(fixedBody("ordinary", "")).toEqual({ isGoods: false, fixedAmount: null, fixedPeriod: null });
  });
});

describe("chargesProgress", () => {
  const charge = (usualAmount: number, paid: number | null): FixedCharge => ({
    categoryId: usualAmount,
    name: "x",
    usualAmount,
    expense: paid === null ? null : { id: 1, amount: paid, spentOn: "2026-12-01" },
  });
  it("compte les cases cochées et ce qui reste à payer au montant habituel", () => {
    expect(chargesProgress([charge(60000, 60000), charge(8000, null), charge(5000, null)])).toEqual({ paid: 1, total: 3, remaining: 13000 });
  });
  it("rien à payer quand tout est coché ou qu'il n'y a aucune charge", () => {
    expect(chargesProgress([charge(60000, 62000)])).toEqual({ paid: 1, total: 1, remaining: 0 });
    expect(chargesProgress([])).toEqual({ paid: 0, total: 0, remaining: 0 });
  });
});

describe("expensesHref", () => {
  it("garde la période dans l'adresse", () => {
    expect(expensesHref({ kind: "month", anchor: "2026-12-10" })).toBe("/admin/depenses?p=month&d=2026-12-10");
  });
});
