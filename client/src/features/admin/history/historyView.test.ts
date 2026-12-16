import { describe, expect, it } from "vitest";
import { historyHref, parseHistoryView, shiftView, summaryWords, viewRange, viewTitle } from "./historyView";

// La vue de la page Historique vit dans l'adresse : recharger ou revenir en arrière garde la période.
const today = "2026-11-14";
const parse = (search: string) => parseHistoryView(new URLSearchParams(search), today);

describe("parseHistoryView", () => {
  it("par défaut : le mois d'aujourd'hui, tous les types", () => {
    expect(parse("")).toEqual({ kind: "month", anchor: today, type: undefined });
  });

  it("lit la période, le jour d'ancrage et le type", () => {
    expect(parse("p=day&d=2026-10-03&type=pickup")).toEqual({ kind: "day", anchor: "2026-10-03", type: "pickup" });
    expect(parse("p=year&d=2025-02-01")).toMatchObject({ kind: "year", anchor: "2025-02-01" });
  });

  it("retombe sur les valeurs par défaut quand l'adresse est truquée ou mal écrite", () => {
    expect(parse("p=siecle&d=pas-une-date&type=autre")).toEqual({ kind: "month", anchor: today, type: undefined });
    expect(parse("d=2026-02-30").anchor).toBe(today);
  });

  it("ne plante pas sur une date qui a le bon format mais n'existe pas (mois 13, jour 32)", () => {
    expect(parse("d=2026-13-01").anchor).toBe(today);
    expect(parse("d=2026-02-32").anchor).toBe(today);
    expect(parse("d=0000-00-00").anchor).toBe(today);
  });
});

describe("historyHref", () => {
  it("écrit l'adresse de la vue, sans type quand il n'y en a pas", () => {
    expect(historyHref({ kind: "month", anchor: "2026-11-14", type: undefined })).toBe(
      "/admin/statistiques?p=month&d=2026-11-14",
    );
    expect(historyHref({ kind: "day", anchor: "2026-11-14", type: "delivery" })).toBe(
      "/admin/statistiques?p=day&d=2026-11-14&type=delivery",
    );
  });

  it("se relit à l'identique", () => {
    const view = { kind: "year" as const, anchor: "2026-01-01", type: "in_store" as const };
    expect(parseHistoryView(new URL(`http://x${historyHref(view)}`).searchParams, today)).toEqual(view);
  });
});

// L'onglet Réparations (atelier, étape 3) est un type de plus de l'adresse.
describe("l'onglet Réparations", () => {
  it("lit type=repair et le garde dans l'adresse", () => {
    expect(parse("type=repair")).toMatchObject({ type: "repair" });
    expect(historyHref({ kind: "month", anchor: today, type: "repair" })).toContain("type=repair");
  });
});

// Relecture finale : sous l'onglet Réparations, la carte « Ventes » parle de réparations rendues et de leur Rendu.
describe("summaryWords", () => {
  it("garde les mots des ventes partout sauf sous l'onglet Réparations", () => {
    expect(summaryWords(undefined).salesTitle).toBe("Ventes");
    expect(summaryWords("in_store").salesTitle).toBe("Ventes");
  });

  it("parle de réparations rendues et du prix payé sous l'onglet Réparations", () => {
    const words = summaryWords("repair");
    expect(words.salesTitle).toBe("Réparations rendues");
    expect(words.salesNote).toMatch(/Rendu/);
    expect(words.profitNote).toMatch(/pièces/);
  });
});

describe("les périodes", () => {
  const view = (search: string) => parse(search);

  it("donne les jours inclus, et remet des dates libres dans l'ordre", () => {
    expect(viewRange(view("p=week&d=2026-12-03"))).toEqual({ from: "2026-11-27", to: "2026-12-03" });
    expect(viewRange(view("p=month&d=2026-12-16"))).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(viewRange(view("p=custom&d=2026-12-01&f=2026-12-10"))).toEqual({ from: "2026-12-01", to: "2026-12-10" });
  });

  it("recule d'une période de même durée", () => {
    expect(viewRange(shiftView(view("p=week&d=2026-12-16"), -1))).toEqual({ from: "2026-12-03", to: "2026-12-09" });
    expect(viewRange(shiftView(view("p=custom&d=2026-12-10&f=2026-12-06"), -1))).toEqual({ from: "2026-12-01", to: "2026-12-05" });
    expect(viewRange(shiftView(view("p=month&d=2026-12-16"), -1))).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });

  it("garde les dates libres dans l'adresse et écrit la période en clair", () => {
    const custom = view("p=custom&d=2026-12-10&f=2026-12-06");
    expect(historyHref(custom)).toContain("f=2026-12-06");
    expect(viewTitle(custom)).toBe("Du 06/12/2026 au 10/12/2026");
  });
});
