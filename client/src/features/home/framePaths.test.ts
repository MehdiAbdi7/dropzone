import { describe, expect, it } from "vitest";
import { framePaths, type SectionLayout } from "./framePaths";

// Les coins de chaque trait, dans l'ordre.
function cornersOf(path: string) {
  let [x, y] = [0, 0];
  return [...path.matchAll(/([MLHV])(-?[\d.]+)(?: (-?[\d.]+))?/g)].map(([, command, a, b]) => {
    if (command === "H") x = Number(a);
    else if (command === "V") y = Number(a);
    else [x, y] = [Number(a), Number(b)];
    return { x, y };
  });
}

// Mises en page mesurées sur l'accueil.
const LAYOUTS: Record<string, SectionLayout> = {
  "catégories, PC": { width: 1366, titleLeft: 435, titleY: 74, titleTop: 56, box: { left: 265, top: 156, bottom: 440 } },
  "arrivages, PC": { width: 1366, titleLeft: 458, titleY: 74, titleTop: 56, box: { left: 79, top: 218, bottom: 834 } },
  "fiche, PC": { width: 1366, titleLeft: 349, titleY: 18, titleTop: 0, box: { left: 99, top: 124, bottom: 752 } },
  "questions, grand écran": { width: 1920, titleLeft: 700, titleY: 18, titleTop: 0, box: { left: 528, top: 68, bottom: 604 } },
  "catégories, tablette": { width: 800, titleLeft: 230, titleY: 80, titleTop: 63, box: { left: 4, top: 166, bottom: 458 } },
  "avis, téléphone": { width: 390, titleLeft: 38, titleY: 72, titleTop: 56, box: { left: 4, top: 148, bottom: 558 } },
};

describe("framePaths", () => {
  it.each(Object.entries(LAYOUTS))("ne passe jamais sous le bloc ni sous le titre : %s", (_, layout) => {
    for (const path of framePaths(layout).paths) {
      const corners = cornersOf(path);
      corners.slice(1).forEach((to, i) => {
        for (let step = 0; step <= 50; step++) {
          const x = corners[i].x + ((to.x - corners[i].x) * step) / 50;
          const y = corners[i].y + ((to.y - corners[i].y) * step) / 50;
          expect(x > layout.box.left - 12 && y > layout.box.top - 12, `${path} (${x}, ${y})`).toBe(false);
          expect(x > layout.titleLeft && y > layout.titleY - 8, `${path} (${x}, ${y})`).toBe(false);
        }
      });
    }
  });

  it("descend toujours le long du bloc, même bas", () => {
    for (const path of framePaths(LAYOUTS["catégories, PC"]).paths) {
      const corners = cornersOf(path);
      corners.slice(1).forEach((to, i) => expect(to.y).toBeGreaterThanOrEqual(corners[i].y));
    }
  });

  it("ne tourne qu'à angle droit ou à 45°, comme les néons du hero", () => {
    for (const layout of Object.values(LAYOUTS)) {
      for (const corners of framePaths(layout).paths.map(cornersOf)) {
        corners.slice(1).forEach((to, i) => {
          const [dx, dy] = [Math.abs(to.x - corners[i].x), Math.abs(to.y - corners[i].y)];
          expect(Math.min(dx, dy, Math.abs(dx - dy))).toBeLessThan(0.01);
        });
      }
    }
  });
});
