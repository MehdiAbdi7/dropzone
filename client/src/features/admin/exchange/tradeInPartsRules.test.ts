import { describe, expect, it } from "vitest";
import { addSalvage, dismantleBody, newPartProblem, setSalvageQuantity, type SalvageLine } from "./tradeInPartsRules";

// Démonter une reprise à 0 DA pour pièces (atelier, étape 6) : ce que la fenêtre garde et ce qui part vers l'API.
const battery: SalvageLine = { partId: 3, name: "Batterie iPhone 13", quantity: 1 };
const camera: SalvageLine = { name: "Caméra arrière", categoryId: 2, salePrice: 12_000, quantity: 1 };

describe("les pièces récupérées", () => {
  it("additionne la même pièce touchée deux fois, stock ou nouvelle", () => {
    expect(addSalvage([battery], battery)).toEqual([{ ...battery, quantity: 2 }]);
    expect(addSalvage([battery, camera], { ...camera, name: " caméra  ARRIÈRE " })).toEqual([battery, { ...camera, quantity: 2 }]);
  });
  it("règle la quantité, bornée à 100, et retire la ligne à 0", () => {
    expect(setSalvageQuantity([battery, camera], 0, 101)[0]?.quantity).toBe(100);
    expect(setSalvageQuantity([battery, camera], 0, 0)).toEqual([camera]);
  });
  it("envoie la pièce du stock sans son nom, la nouvelle en entier", () => {
    expect(dismantleBody([battery, camera])).toEqual([{ partId: 3, quantity: 1 }, camera]);
  });
});

describe("newPartProblem", () => {
  const parts = [{ name: "Batterie iPhone 13" }];
  it("demande un nom puis un prix de revente", () => {
    expect(newPartProblem("", "1000", parts)).toContain("nom");
    expect(newPartProblem("Caméra", "", parts)).toContain("prix");
    expect(newPartProblem("Caméra", "1000", parts)).toBeNull();
  });
  it("renvoie vers la pièce qui existe déjà", () => {
    expect(newPartProblem("batterie  iphone 13", "1000", parts)).toContain("existe déjà");
  });
});
