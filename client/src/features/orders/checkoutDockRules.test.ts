import { describe, expect, it } from "vitest";
import { isTypingField, showCheckoutDock } from "./checkoutDockRules";

describe("showCheckoutDock", () => {
  it("montre la barre tant que la validation est sous l'écran", () => {
    expect(showCheckoutDock({ validationTop: 1400, viewportHeight: 800, typing: false })).toBe(true);
  });

  it("la cache quand la validation arrive à l'écran, assez haut pour dépasser la barre", () => {
    expect(showCheckoutDock({ validationTop: 600, viewportHeight: 800, typing: false })).toBe(false);
  });

  it("la garde tant que la validation n'est que derrière la barre", () => {
    expect(showCheckoutDock({ validationTop: 760, viewportHeight: 800, typing: false })).toBe(true);
  });

  it("reste cachée une fois la validation dépassée (pied de page)", () => {
    expect(showCheckoutDock({ validationTop: -900, viewportHeight: 800, typing: false })).toBe(false);
  });

  it("la cache pendant la saisie, clavier ouvert", () => {
    expect(showCheckoutDock({ validationTop: 1400, viewportHeight: 800, typing: true })).toBe(false);
  });
});

describe("isTypingField", () => {
  it("reconnaît les champs qui ouvrent un clavier", () => {
    expect(isTypingField({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingField({ tagName: "INPUT", type: "text" })).toBe(true);
    expect(isTypingField({ tagName: "INPUT", type: "tel" })).toBe(true);
  });

  it("laisse la barre pour une tuile, une case, une liste ou un bouton", () => {
    expect(isTypingField({ tagName: "INPUT", type: "radio" })).toBe(false);
    expect(isTypingField({ tagName: "INPUT", type: "checkbox" })).toBe(false);
    expect(isTypingField({ tagName: "SELECT" })).toBe(false);
    expect(isTypingField({ tagName: "BUTTON" })).toBe(false);
  });
});
