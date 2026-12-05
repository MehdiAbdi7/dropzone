import { describe, expect, it } from "vitest";
import { linePrice, reportParts } from "./orderLines";

// Les articles du suivi (05/12, demande de Mehdi) : la fiche d'état en étiquettes et le prix écrit une seule fois.
describe("reportParts", () => {
  it("découpe la fiche d'état en une étiquette par information", () => {
    expect(reportParts("Note 9/10 · Batterie 87 % · Sans boîte")).toEqual(["Note 9/10", "Batterie 87 %", "Sans boîte"]);
  });

  it("un neuf n'a pas de fiche", () => {
    expect(reportParts(null)).toEqual([]);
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
