import { describe, expect, it } from "vitest";
import { opening } from "./tear";

const flaps = [0, 1, 2, 3, 4, 5, 6, 7, 8];

describe("la déchirure d'une affiche", () => {
  it("laisse l'affiche entière au départ, et n'en laisse rien à la fin", () => {
    for (const flap of flaps) {
      expect(opening(0, flap)).toBe(0);
      expect(opening(1, flap)).toBeCloseTo(1);
    }
  });

  it("ne se referme jamais", () => {
    for (const flap of flaps) {
      for (let step = 1; step <= 50; step++) expect(opening(step / 50, flap)).toBeGreaterThanOrEqual(opening((step - 1) / 50, flap));
    }
  });
});
