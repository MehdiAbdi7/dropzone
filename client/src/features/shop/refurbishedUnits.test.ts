import { describe, expect, it } from "vitest";
import { occasionName } from "./refurbishedUnits";

// Le nom de chaque appareil dans la liste déroulante des occasions (29/11, remarque de Mehdi) : « Occasion 1 », « Occasion 2 »…,
// sans détail ; le détail est sur la fiche de l'appareil choisi.
describe("occasionName", () => {
  it("numérote à partir de 1 dans l'ordre de la liste", () => {
    expect(occasionName(0)).toBe("Occasion 1");
    expect(occasionName(1)).toBe("Occasion 2");
    expect(occasionName(11)).toBe("Occasion 12");
  });

  it("ne met aucun détail dans le nom", () => {
    expect(occasionName(0)).not.toMatch(/Go|état|batterie|DA/);
  });
});
