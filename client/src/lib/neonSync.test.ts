import { describe, expect, it } from "vitest";
import { NEON_CYCLE_MS, syncedStart } from "./neonSync";

describe("syncedStart", () => {
  it("fait partir une pulsation au prochain début de cycle", () => {
    expect(syncedStart(1000, 0, 1000)).toBe(NEON_CYCLE_MS);
    expect(syncedStart(5000, 0, 5000)).toBe(2 * NEON_CYCLE_MS);
  });

  it("tient compte du délai de l'animation", () => {
    // Le socle du hero attend 2,2 s : son premier cycle doit quand même tomber sur l'horloge commune.
    expect(syncedStart(0, 2200, 2200)).toBe(NEON_CYCLE_MS - 2200);
  });

  it("ne touche pas une pulsation déjà calée", () => {
    expect(syncedStart(NEON_CYCLE_MS, 0, 7000)).toBeNull();
    expect(syncedStart(-2200, 2200, 7000)).toBeNull();
  });
});
