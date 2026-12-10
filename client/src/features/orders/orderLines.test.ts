import { describe, expect, it } from "vitest";
import { linePrice, reportParts, reportRows } from "./orderLines";

// Les articles du suivi (05/12, demande de Mehdi) : la fiche d'état en étiquettes et le prix écrit une seule fois.
describe("reportParts", () => {
  it("découpe la fiche d'état en une étiquette par information", () => {
    expect(reportParts("Note 9/10 · Batterie 87 % · Sans boîte")).toEqual(["Note 9/10", "Batterie 87 %", "Sans boîte"]);
  });

  it("un neuf n'a pas de fiche", () => {
    expect(reportParts(null)).toEqual([]);
  });
});

describe("reportRows", () => {
  it("sépare chaque information en libellé et valeur", () => {
    const report = "Note 8/10 · Batterie non mesurée · Remplacé : rien · Sans boîte · Réf. A12 · Détails : Comme neuf";
    expect(reportRows(report)).toEqual([
      { label: "Note", value: "8/10" },
      { label: "Batterie", value: "Non mesurée" },
      { label: "Remplacé", value: "Rien" },
      { label: "Boîte", value: "Sans boîte" },
      { label: "Réf.", value: "A12" },
      { label: "Détails", value: "Comme neuf" },
    ]);
  });

  it("garde entiers des détails qui contiennent le séparateur", () => {
    expect(reportRows("Détails : Comme neuf · avec chargeur")).toEqual([{ label: "Détails", value: "Comme neuf · avec chargeur" }]);
  });
});

describe("linePrice", () => {
  const item = { unitPrice: 161000, quantity: 1, isGift: false };

  it("ne répète pas un prix égal au total de la commande", () => {
    expect(linePrice(item, 161000)).toBeNull();
  });

  it("l'écrit quand le total diffère (livraison ou autres articles)", () => {
    expect(linePrice(item, 161800)).toBe(161000);
  });

  it("compte la quantité", () => {
    expect(linePrice({ ...item, quantity: 2 }, 400000)).toBe(322000);
  });

  it("un cadeau n'a pas de prix à écrire", () => {
    expect(linePrice({ ...item, isGift: true }, 200000)).toBeNull();
  });
});
