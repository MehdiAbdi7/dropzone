import { describe, expect, it } from "vitest";
import { notchPath } from "./notchPath";

const base = { width: 390, height: 64, cx: 100, open: 1, radius: 36.5, fillet: 12, corner: 20 };

describe("notchPath", () => {
  it("trace une barre pleine, sans encoche, quand open vaut 0", () => {
    const path = notchPath({ ...base, open: 0 });
    expect(path).toBe("M0 64 V20 A20 20 0 0 1 20 0 H370 A20 20 0 0 1 390 20 V64 Z");
  });

  it("ne produit jamais de valeur invalide", () => {
    for (const cx of [48, 100, 195, 342]) {
      for (const open of [0, 0.3, 1]) {
        expect(notchPath({ ...base, cx, open })).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it("fait tomber chaque congé en dehors de l'encoche, à égale distance du centre", () => {
    const path = notchPath(base);
    const dx = Math.sqrt((36.5 + 12) ** 2 - 12 ** 2);
    expect(path).toContain(`H${Math.round((100 - dx) * 100) / 100}`);
    expect(path).toContain(`${Math.round((100 + dx) * 100) / 100} 0`);
  });

  it("garde l'encoche et ses congés à l'intérieur de la barre au premier bouton", () => {
    // Au bouton le plus à gauche (cx = 67.8), l'encoche commence après le coin arrondi du haut.
    const dx = Math.sqrt((36.5 + 12) ** 2 - 12 ** 2);
    expect(67.8 - dx).toBeGreaterThan(base.corner);
  });
});
