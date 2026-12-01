import { describe, expect, it } from "vitest";
import { filletFor, notchPath } from "./notchPath";

// La géométrie de NotchNav (02/12) : barre de 390 px, encoche de 37 px de rayon enfoncée de 10 px, épaules de 22 px au plus.
const base = { width: 390, height: 76, cx: 195, open: 1, radius: 37, depth: 10, fillet: 22, corner: 24 };

// Les nombres d'un tracé, dans l'ordre.
const numbers = (path: string) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe("notchPath", () => {
  it("trace une barre pleine, sans encoche, quand open vaut 0", () => {
    expect(notchPath({ ...base, open: 0 })).toBe("M0 76 V24 A24 24 0 0 1 24 0 H366 A24 24 0 0 1 390 24 V76 Z");
  });

  it("ne produit jamais de valeur invalide, à toutes les positions et ouvertures", () => {
    for (const cx of [60, 70, 100, 195, 320, 330]) {
      for (const open of [0, 0.05, 0.3, 1]) {
        expect(notchPath({ ...base, cx, open })).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it("donne des épaules pleines au milieu, symétriques autour de l'encoche", () => {
    const path = notchPath(base);
    expect(path).toContain("A22 22 0 0 1");
    const dx = Math.sqrt(37 ** 2 - 10 ** 2 + 2 * 22 * (37 + 10));
    expect(path).toContain(`H${Math.round((195 - dx) * 100) / 100}`);
    expect(path).toContain(`${Math.round((195 + dx) * 100) / 100} 0 H366`);
  });

  it("au premier bouton, resserre l'épaule puis le coin, sans jamais faire d'angle vif ni revenir en arrière", () => {
    // Le premier bouton de NotchNav sur 390 px (marge de 28 px, 5 colonnes) : cx = 28 + 334 / 10.
    const path = notchPath({ ...base, cx: 28 + 334 / 10 });
    // Le coin du haut à gauche : « V<c> A<c> <c> 0 0 1 <c> 0 », puis le bord du haut jusqu'à l'épaule (« H<x> »).
    const [corner] = numbers(path.slice(path.indexOf(" V")));
    const leftStart = Number(path.match(/ H(-?[\d.]+)/)?.[1]);
    const leftFillet = numbers(path.slice(path.indexOf(" H"))).at(1) ?? 0;
    expect(corner).toBeGreaterThan(5);
    expect(corner).toBeLessThanOrEqual(base.corner);
    expect(leftStart).toBeGreaterThanOrEqual(corner);
    expect(leftFillet).toBeGreaterThanOrEqual(8);
  });

  it("au dernier bouton, fait la même chose à droite (symétrie)", () => {
    const first = notchPath({ ...base, cx: 28 + 334 / 10 });
    const last = notchPath({ ...base, cx: 390 - (28 + 334 / 10) });
    const leftCorner = numbers(first.slice(first.indexOf(" V")))[0];
    const rightCorner = numbers(last.slice(last.lastIndexOf(" A"))).at(0);
    expect(rightCorner).toBeCloseTo(leftCorner, 1);
  });
});

describe("filletFor", () => {
  it("garde l'épaule pleine quand il y a la place", () => {
    expect(filletFor(200, 37, 10, 22)).toBe(22);
  });

  it("donne l'épaule qui tient juste dans la place disponible", () => {
    const f = filletFor(50, 37, 10, 22);
    expect(f).toBeLessThan(22);
    expect(Math.sqrt(37 ** 2 - 10 ** 2 + 2 * f * (37 + 10))).toBeCloseTo(50, 5);
  });

  it("ne descend jamais sous 0", () => {
    expect(filletFor(10, 37, 10, 22)).toBe(0);
  });
});
