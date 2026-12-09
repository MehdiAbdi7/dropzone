import { describe, expect, it } from "vitest";
import { uncountedDays } from "./uncounted";

const day = (closedAt: string | null, countedCash: number | null) => ({ openingFloat: 0, openedAt: "", closedAt, countedCash });

describe("uncountedDays", () => {
  it("vaut 0 sans données, avec une caisse ouverte ou déjà comptée", () => {
    expect(uncountedDays(undefined)).toBe(0);
    expect(uncountedDays({ day: day(null, null), toCount: [] })).toBe(0);
    expect(uncountedDays({ day: day("2026-12-10T19:00:00Z", 5000), toCount: [] })).toBe(0);
  });

  it("compte les jours passés et la caisse du jour fermée sans comptage", () => {
    const past = [{ date: "2026-12-08", expectedCash: 8000 }];
    expect(uncountedDays({ day: null, toCount: past })).toBe(1);
    expect(uncountedDays({ day: day("2026-12-10T19:00:00Z", null), toCount: past })).toBe(2);
  });

  it("accepte une réponse gardée sans la liste des jours passés", () => {
    expect(uncountedDays({ day: day("2026-12-10T19:00:00Z", null) })).toBe(1);
  });
});
