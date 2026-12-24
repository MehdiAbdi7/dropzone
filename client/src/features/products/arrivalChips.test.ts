import { describe, expect, it } from "vitest";
import { arrivalChips } from "./arrivalChips";

describe("arrivalChips", () => {
  it("range le stockage puis la batterie, sans la couleur, la SIM ni la RAM", () => {
    expect(arrivalChips({ arrivalOptions: { RAM: "12 Go", SIM: "Une SIM", Couleur: "Noir", Stockage: "256 Go" }, arrivalBattery: 87 })).toEqual([
      "256 Go",
      "Batterie 87 %",
    ]);
  });

  it("met le processeur et la carte graphique d'un PC en premier", () => {
    expect(arrivalChips({ arrivalOptions: { Stockage: "1 To", "Carte graphique": "RTX 4060", Processeur: "i7-13700H" } })).toEqual(["i7-13700H", "RTX 4060", "1 To"]);
  });

  it("dit ce qui manque à un appareil, jamais à un accessoire", () => {
    expect(arrivalChips({ arrivalOptions: { Couleur: "Gris" } }, "laptop")).toEqual(["Processeur non précisé", "Stockage non précisé"]);
    expect(arrivalChips({ arrivalOptions: { Couleur: "Rose" }, arrivalBattery: 86 }, "phone")).toEqual(["Stockage non précisé", "Batterie 86 %"]);
    expect(arrivalChips({ arrivalOptions: { Couleur: "Noir" } }, "accessory")).toEqual([]);
    expect(arrivalChips({}, "laptop")).toEqual([]);
  });

  it("ne montre rien sans ces informations (liste ordinaire, ou API pas encore à jour)", () => {
    expect(arrivalChips({})).toEqual([]);
    expect(arrivalChips({ arrivalOptions: { Couleur: "Noir" }, arrivalBattery: null })).toEqual([]);
  });
});
