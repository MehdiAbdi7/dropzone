import { describe, expect, it } from "vitest";
import { topSpace } from "./falseTop";

describe("haut de page coupé dans Instagram", () => {
  it("rend la hauteur cachée quand la page revient seule trop bas", () => {
    expect(topSpace({ pulledDown: true, lowest: 5, rest: 62, space: 0 })).toBe(62);
  });

  it("ne touche à rien quand la page remonte normalement", () => {
    // Le rebond ordinaire d'un iPhone : au-dessus de zéro, puis retour à zéro.
    expect(topSpace({ pulledDown: true, lowest: -40, rest: 0, space: 0 })).toBe(0);
    // Arrêtée à 62 px en remontant, sans revenir en arrière.
    expect(topSpace({ pulledDown: true, lowest: 62, rest: 62, space: 0 })).toBe(0);
    // Le doigt allait vers le haut : elle descend normalement.
    expect(topSpace({ pulledDown: false, lowest: 10, rest: 90, space: 0 })).toBe(0);
    expect(topSpace({ pulledDown: true, lowest: 400, rest: 460, space: 0 })).toBe(0);
  });

  it("garde le vide tant que la marge est fausse, puis l'enlève", () => {
    expect(topSpace({ pulledDown: true, lowest: 20, rest: 62, space: 62 })).toBe(62);
    expect(topSpace({ pulledDown: true, lowest: -30, rest: 0, space: 62 })).toBe(0);
  });
});
