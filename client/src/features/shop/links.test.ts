import { describe, expect, it } from "vitest";
import { deviceHref, modelHref, seriesHref } from "./links";

describe("les liens de la Boutique", () => {
  it("un modèle ou une série ouvre la page de sa catégorie dessus", () => {
    expect(modelHref("smartphones", "iphone-15-plus")).toBe("/boutique/smartphones?modele=iphone-15-plus");
    expect(seriesHref("smartphones", "iphone", "iphone-15")).toBe("/boutique/smartphones/iphone?serie=iphone-15");
  });

  it("un appareil ouvre sa fiche dans son état, sur sa couleur si elle est donnée", () => {
    expect(deviceHref("iphone-17-pro", "new")).toBe("/produits/iphone-17-pro/couleurs?etat=neuf");
    expect(deviceHref("iphone-17-pro", "refurbished", "Orange cosmique")).toBe("/produits/iphone-17-pro/couleurs?etat=occasion&couleur=Orange%20cosmique");
  });
});
