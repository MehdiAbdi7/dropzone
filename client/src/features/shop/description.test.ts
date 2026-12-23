import { describe, expect, it } from "vitest";
import { descriptionFor } from "./description";

const text = "Écran 6,1 pouces. Système : iOS. Disponible en neuf scellé, garantie 12 mois.";

describe("descriptionFor", () => {
  it("n'annonce pas le neuf et sa garantie sur une occasion", () => {
    expect(descriptionFor(text, "refurbished")).toBe("Écran 6,1 pouces. Système : iOS.");
  });

  it("garde la phrase sur le neuf et avant le choix de l'état", () => {
    expect(descriptionFor(text, "new")).toBe(text);
    expect(descriptionFor(text)).toBe(text);
  });

  it("ne touche pas à une description écrite autrement", () => {
    expect(descriptionFor("Comme neuf, avec sa boîte.", "refurbished")).toBe("Comme neuf, avec sa boîte.");
  });
});
