import { describe, expect, it } from "vitest";
import { addMonths, isDueDate, monthsOf, nextDue, shareInRange } from "../src/modules/expenses/chargeSchedule.js";

describe("échéancier", () => {
  it("ajoute des mois, en restant à la fin du mois quand le jour n'existe pas", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-03-15", 6)).toBe("2026-09-15");
    expect(monthsOf(2, "year")).toBe(24);
  });
  it("donne la première échéance pas encore payée", () => {
    expect(nextDue("2026-01-31", 1, new Set())).toBe("2026-01-31");
    expect(nextDue("2026-01-31", 1, new Set(["2026-01-31", "2026-02-28"]))).toBe("2026-03-31");
  });
  it("reconnaît une date de l'échéancier", () => {
    expect(isDueDate("2026-03-15", 6, "2027-03-15")).toBe(true);
    expect(isDueDate("2026-03-15", 6, "2026-04-15")).toBe(false);
    expect(isDueDate("2026-03-15", 6, "2025-09-15")).toBe(false);
  });
});

describe("répartition", () => {
  it("un loyer d'un an compte pour 1/12 dans chaque mois couvert, rien hors de la période couverte", () => {
    expect(shareInRange(600000, "2026-03-15", 12, "2026-03-01", "2026-03-31")).toBe(50000);
    expect(shareInRange(600000, "2026-03-15", 12, "2027-02-01", "2027-02-28")).toBe(50000);
    expect(shareInRange(600000, "2026-03-15", 12, "2026-02-01", "2026-02-28")).toBe(0);
    expect(shareInRange(600000, "2026-03-15", 12, "2026-01-01", "2026-12-31")).toBe(500000);
  });
  it("une vue d'un jour prend la part du mois au nombre de jours", () => {
    expect(shareInRange(31000, "2026-12-01", 1, "2026-12-10", "2026-12-10")).toBe(1000);
  });
});
