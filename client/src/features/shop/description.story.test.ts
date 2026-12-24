import { describe, expect, it } from "vitest";
import { highlights, presentation } from "./description";

describe("presentation", () => {
  it("retire les phrases tirées de la fiche technique et garde le reste", () => {
    const text = "Le plus grand des iPhone. Écran 6,9 pouces, puce A20. Système : iOS. Disponible en neuf scellé, garantie 12 mois. Livré avec un câble.";
    expect(presentation(text)).toBe("Le plus grand des iPhone. Livré avec un câble.");
  });

  it("garde tout plutôt que de ne rien montrer", () => {
    expect(presentation("Écran 16 pouces.")).toBe("Écran 16 pouces.");
  });
});

describe("highlights", () => {
  it("en montre quatre au plus, dans l'ordre voulu", () => {
    const rows: [string, string][] = [["Système", "iOS"], ["Batterie", "45 h"], ["Puce", "A20"], ["Ports", "USB-C"], ["Écran", "6,9"], ["Appareil photo", "48 Mpx"]];
    expect(highlights(rows).map(([label]) => label)).toEqual(["Écran", "Puce", "Appareil photo", "Batterie"]);
  });
});
