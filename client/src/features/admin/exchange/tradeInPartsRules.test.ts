import { describe, expect, it } from "vitest";
import { addLine, dismantleBody, guessReplacedPart, recoveredTotal, type DismantleLine } from "./tradeInPartsRules";

const battery: DismantleLine = { key: 1, isNew: false, name: "Batterie iPhone 13", categoryId: 1, compatible: false, health: "90", salePrice: "9000", unitCost: "6000", quantity: 1 };

describe("les pièces récupérées", () => {
  it("additionne la même pièce touchée deux fois, pas un autre état", () => {
    expect(addLine([battery], { ...battery, key: 2 })).toEqual([{ ...battery, quantity: 2 }]);
    expect(addLine([battery], { ...battery, key: 2, health: "80" })).toHaveLength(2);
  });
  it("additionne la valeur d'achat", () => {
    expect(recoveredTotal([{ ...battery, quantity: 2 }, { ...battery, unitCost: "" }])).toBe(12_000);
  });
  it("envoie des nombres, la santé vide devient « sans objet »", () => {
    expect(dismantleBody([{ ...battery, health: "" }]).parts).toEqual([
      { name: "Batterie iPhone 13", categoryId: 1, compatible: false, batteryHealth: null, salePrice: 9000, unitCost: 6000, quantity: 1 },
    ]);
  });
  it("dit ce qui manque", () => {
    expect(dismantleBody([]).error).toContain("au moins une pièce");
    expect(dismantleBody([{ ...battery, unitCost: "" }]).error).toContain("prix d'achat");
    expect(dismantleBody([{ ...battery, salePrice: "" }]).error).toContain("prix de vente");
    expect(dismantleBody([{ ...battery, health: "120" }]).error).toContain("santé");
    expect(dismantleBody([battery, { ...battery, key: 2 }]).error).toContain("deux fois");
  });
});

describe("guessReplacedPart", () => {
  const labels = ["Écran", "Batterie", "Caméra arrière", "Cache arrière"];
  it("reconnaît la pièce par son nom ou le mot du magasin", () => {
    expect(guessReplacedPart(labels, "Batterie iPhone 13", "Batterie")).toBe("Batterie");
    expect(guessReplacedPart(labels, "Afficheur OLED", "Afficheur")).toBe("Écran");
    expect(guessReplacedPart(labels, "Vitre arrière Titane", "Autres")).toBe("Cache arrière");
    expect(guessReplacedPart(labels, "Vis", "Divers")).toBeNull();
  });
});
