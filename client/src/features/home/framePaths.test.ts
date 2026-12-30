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

const pathsOf = (layout: SectionLayout) => framePaths(layout)?.paths ?? [];

// Mises en page mesurées sur le site.
const LAYOUTS: Record<string, SectionLayout> = {
  "catégories, PC": { width: 1366, title: { left: 435, y: 74, top: 56 }, box: { left: 265, top: 156, bottom: 440 } },
  "arrivages, PC": { width: 1366, title: { left: 458, y: 74, top: 56 }, box: { left: 79, top: 218, bottom: 834 } },
  "fiche, PC": { width: 1366, title: { left: 349, y: 18, top: 0 }, box: { left: 99, top: 124, bottom: 752 } },
  "questions, grand écran": { width: 1920, title: { left: 700, y: 18, top: 0 }, box: { left: 528, top: 68, bottom: 604 } },
  "catégories, tablette": { width: 800, title: { left: 230, y: 80, top: 63 }, box: { left: 4, top: 166, bottom: 458 } },
  "suivi, PC": { width: 1366, title: { left: 300, y: 160, top: 118 }, box: { left: 299, top: 258, bottom: 668 } },
  "connexion, PC": { width: 1366, title: null, box: { left: 460, top: 247, bottom: 628 } },
  "conditions, PC": { width: 1366, title: { left: 306, y: 121, top: 100 }, box: { left: 299, top: 165, bottom: 2600 } },
  "connexion, téléphone": { width: 390, title: null, box: { left: 4, top: 245, bottom: 600 } },
  "mot de passe oublié, PC": { width: 1366, title: { left: 402, y: 257, top: 236 }, box: { left: 460, top: 333, bottom: 552 } },
  "commander, PC": { width: 1366, title: null, box: { left: 99, top: 96, bottom: 640 } },
  "avis, téléphone": { width: 390, title: { left: 38, y: 72, top: 56 }, box: { left: 4, top: 148, bottom: 558 } },
};

describe("framePaths", () => {
  it.each(Object.entries(LAYOUTS))("ne passe jamais sous le bloc ni sous le titre : %s", (_, layout) => {
    for (const path of pathsOf(layout)) {
      const corners = cornersOf(path);
      corners.slice(1).forEach((to, i) => {
        for (let step = 0; step <= 50; step++) {
          const x = corners[i].x + ((to.x - corners[i].x) * step) / 50;
          const y = corners[i].y + ((to.y - corners[i].y) * step) / 50;
          expect(x > layout.box.left - 12 && y > layout.box.top - 12, `${path} (${x}, ${y})`).toBe(false);
          expect(x > (layout.title?.left ?? Infinity) && y > (layout.title?.y ?? 0) - 8, `${path} (${x}, ${y})`).toBe(false);
        }
      });
    }
  });

  it("descend toujours le long du bloc, même bas", () => {
    for (const path of pathsOf(LAYOUTS["catégories, PC"])) {
      const corners = cornersOf(path);
      corners.slice(1).forEach((to, i) => expect(to.y).toBeGreaterThanOrEqual(corners[i].y));
    }
  });

  it("ne tourne qu'à angle droit ou à 45°, comme les néons du hero", () => {
    for (const layout of Object.values(LAYOUTS)) {
      for (const corners of pathsOf(layout).map(cornersOf)) {
        corners.slice(1).forEach((to, i) => {
          const [dx, dy] = [Math.abs(to.x - corners[i].x), Math.abs(to.y - corners[i].y)];
          expect(Math.min(dx, dy, Math.abs(dx - dy))).toBeLessThan(0.01);
        });
      }
    }
  });

  it("ne dessine rien sur téléphone quand le bloc touche presque l'en-tête", () => {
    expect(framePaths({ width: 390, title: null, box: { left: 4, top: 96, bottom: 700 } })).toBeNull();
  });
});
