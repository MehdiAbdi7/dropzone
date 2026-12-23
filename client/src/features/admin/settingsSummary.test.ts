import { describe, expect, it } from "vitest";
import { hoursSummary, reservationActive, reservationSummary } from "./settingsSummary";

// 2026-12-23 est un mercredi (jour 3), 2026-12-25 un vendredi (jour 5).
const hours = { openingTime: "09:00", closingTime: "19:00", closedDays: [5], week: { "3": { openingTime: "10:00", closingTime: "20:00" } }, days: [] };

describe("hoursSummary", () => {
  it("dit les horaires du jour, ou que le magasin est fermé", () => {
    expect(hoursSummary(hours, "2026-12-23")).toBe("Aujourd'hui : 10h00 à 20h00");
    expect(hoursSummary(hours, "2026-12-25")).toBe("Aujourd'hui : fermé");
  });

  it("suit un jour réglé à part, même un jour de fermeture", () => {
    const special = { ...hours, days: [{ date: "2026-12-25", openingTime: "16:00", closingTime: "22:00" }] };
    expect(hoursSummary(special, "2026-12-25")).toBe("Aujourd'hui : 16h00 à 22h00");
  });
});

describe("la réservation", () => {
  it("n'est proposée qu'avec une avance et au moins un numéro", () => {
    expect(reservationActive({ advance: 5000, baridiNumber: "", ccpNumber: "123" })).toBe(true);
    expect(reservationActive({ advance: 5000, baridiNumber: " ", ccpNumber: "" })).toBe(false);
    expect(reservationActive({ advance: 0, baridiNumber: "007", ccpNumber: "123" })).toBe(false);
  });

  it("dit pourquoi elle est coupée", () => {
    expect(reservationSummary({ advance: 0, baridiNumber: "", ccpNumber: "" })).toContain("Coupée");
  });
});
