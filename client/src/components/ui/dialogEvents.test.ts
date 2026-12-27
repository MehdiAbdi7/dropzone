import { describe, expect, it } from "vitest";
import { isOutside, isOwnCloseEvent } from "./dialogEvents";

// Une fenêtre dans une fenêtre (le Détail ouvert depuis la recherche de produit) : React fait remonter le
// `onClose` de la fenêtre intérieure jusqu'à la fenêtre extérieure. Chaque fenêtre ne doit réagir qu'à SA
// propre fermeture.
describe("isOwnCloseEvent", () => {
  it("vrai quand la fenêtre qui a reçu l'événement est celle qui l'écoute", () => {
    const dialog = {};
    expect(isOwnCloseEvent({ target: dialog, currentTarget: dialog })).toBe(true);
  });

  it("faux quand l'événement vient d'une fenêtre à l'intérieur", () => {
    expect(isOwnCloseEvent({ target: {}, currentTarget: {} })).toBe(false);
  });
});

describe("isOutside", () => {
  const window = { left: 100, right: 300, top: 200, bottom: 600 };
  it("faux dans la fenêtre, bords compris", () => {
    expect(isOutside(window, { x: 200, y: 400 })).toBe(false);
    expect(isOutside(window, { x: 100, y: 600 })).toBe(false);
  });
  it("vrai à côté, d'un côté comme de l'autre", () => {
    expect([
      { x: 99, y: 400 },
      { x: 301, y: 400 },
      { x: 200, y: 199 },
      { x: 200, y: 601 },
    ].map((point) => isOutside(window, point))).toEqual([true, true, true, true]);
  });
});
