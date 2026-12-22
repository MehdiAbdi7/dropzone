import { describe, expect, it } from "vitest";
import { NEON_CYCLE_MS, followsClock, syncedStart } from "./neonSync";

describe("syncedStart", () => {
  it("place une pulsation là où en sont déjà les autres", () => {
    expect(syncedStart(1500, 0, 1500, 500)).toBe(500);
    expect(syncedStart(6000, 0, 6000, 500)).toBe(500 + NEON_CYCLE_MS);
  });

  it("tient compte du délai de l'animation", () => {
    expect(syncedStart(1000, 900, 1900, 500)).toBe(500 - 900);
  });

  it("ne touche pas une pulsation déjà calée", () => {
    expect(syncedStart(500, 0, 7000, 500)).toBeNull();
    expect(syncedStart(500 + NEON_CYCLE_MS - 900, 900, 7000, 500)).toBeNull();
  });
});

describe("followsClock", () => {
  it("accepte moins d'une milliseconde d'écart, des deux côtés", () => {
    expect(followsClock(500.4, 0, 500)).toBe(true);
    expect(followsClock(499.6, 0, 500)).toBe(true);
    expect(followsClock(520, 0, 500)).toBe(false);
  });
});
