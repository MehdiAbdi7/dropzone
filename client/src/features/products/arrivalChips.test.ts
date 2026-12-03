import { describe, expect, it } from "vitest";
import { arrivalChips } from "./arrivalChips";

describe("arrivalChips", () => {
  it("range le stockage puis la RAM et la batterie, sans la couleur ni la SIM", () => {
    expect(arrivalChips({ arrivalOptions: { RAM: "12 Go", SIM: "Une SIM", Couleur: "Noir", Stockage: "256 Go" }, arrivalBattery: 87 })).toEqual([
      "256 Go",
      "12 Go RAM",
      "Batterie 87 %",
    ]);
  });

  it("met le processeur et la carte graphique d'un PC en premier", () => {
    expect(arrivalChips({ arrivalOptions: { Stockage: "1 To", "Carte graphique": "RTX 4060", Processeur: "i7-13700H" } })).toEqual(["i7-13700H", "RTX 4060", "1 To"]);
  });

  it("ne montre rien sans ces informations (liste ordinaire, ou API pas encore à jour)", () => {
    expect(arrivalChips({})).toEqual([]);
    expect(arrivalChips({ arrivalOptions: { Couleur: "Noir" }, arrivalBattery: null })).toEqual([]);
  });
});
