import { describe, expect, it } from "vitest";
import type { DeviceOffer } from "@/types/api";
import { configOf, nameUnits, stateChips, unitChips } from "./variantNames";

const units = (...storages: (string | undefined)[]) => storages.map((Stockage) => ({ options: { RAM: "8 Go", ...(Stockage ? { Stockage } : {}) } as Record<string, string> }));

describe("nameUnits", () => {
  it("nomme par le stockage quand il les distingue, même un appareil seul", () => {
    expect(nameUnits(units("256 Go", "512 Go"))).toEqual({ byStorage: true, labels: ["256 Go", "512 Go"] });
    expect(nameUnits(units("256 Go"))).toEqual({ byStorage: true, labels: ["256 Go"] });
  });

  it("même stockage, ou stockage inconnu : des variantes numérotées", () => {
    expect(nameUnits(units("256 Go", "256 Go"))).toEqual({ byStorage: false, labels: ["Variante 1", "Variante 2"] });
    expect(nameUnits(units("256 Go", undefined))).toEqual({ byStorage: false, labels: ["Variante 1", "Variante 2"] });
  });
});

describe("unitChips", () => {
  const used = (label: string, state: Partial<DeviceOffer>, options: Record<string, string> = {}) => ({ label, offer: { condition: "refurbished" as const, price: 1, options: { Couleur: "Noir", Stockage: "256 Go", ...options }, ...state } });
  const chips = (...choices: ReturnType<typeof used>[]) => choices.map((choice) => unitChips(choice, choices, "phone"));

  it("un appareil seul : sa description, sans la RAM", () => {
    expect(chips(used("256 Go", { battery: 91, grade: 9, parts: 1 }, { RAM: "8 Go" }))).toEqual([["256 Go", "Batterie 91 %", "État 9/10", "1 pièce changée"]]);
  });

  it("plusieurs : seulement ce qui diffère", () => {
    expect(chips(used("Variante 1", { battery: 98, grade: 10, parts: 3 }, { RAM: "8 Go" }), used("Variante 2", { battery: 89, grade: 10, parts: 0, defects: 0, withBox: true }))).toEqual([
      ["Batterie 98 %", "3 pièces changées"],
      ["Batterie 89 %", "Aucun défaut", "Avec sa boîte"],
    ]);
  });

  it("le stockage déjà écrit sur la puce ne se répète pas", () => {
    expect(chips(used("256 Go", { battery: 88 }), used("128 Go", { battery: 90 }, { Stockage: "128 Go" }))).toEqual([["Batterie 88 %"], ["Batterie 90 %"]]);
  });

  it("la RAM, quand c'est elle qui diffère", () => {
    expect(chips(used("Variante 1", {}, { RAM: "16 Go" }), used("Variante 2", {}, { RAM: "32 Go" }))).toEqual([["RAM 16 Go"], ["RAM 32 Go"]]);
  });

  it("un défaut commun aux deux se lit quand même", () => {
    expect(chips(used("Variante 1", { battery: 80, defects: 2 }), used("Variante 2", { battery: 85, defects: 2, limitations: ["Wi-Fi seulement"] }))).toEqual([
      ["Batterie 80 %", "2 défauts"],
      ["Batterie 85 %", "2 défauts", "Wi-Fi seulement"],
    ]);
  });

  it("un stockage absent du Catalogue se dit, au lieu de laisser une carte vide", () => {
    expect(chips(used("Variante 1", { battery: 86 }, { Stockage: "" }))).toEqual([["Stockage non précisé", "Batterie 86 %"]]);
  });

  it("« Aucun défaut » : seulement sur un appareil noté, sans défaut ni pièce changée", () => {
    expect(chips(used("256 Go", { grade: 9, defects: 0, parts: 0 }))).toEqual([["256 Go", "État 9/10", "Aucun défaut"]]);
    expect(chips(used("256 Go", { defects: 0, parts: 0 }))).toEqual([["256 Go"]]);
  });
});

describe("un PC", () => {
  const pc: DeviceOffer = { condition: "refurbished", price: 1, options: { Stockage: "1 To", Couleur: "Noir", RAM: "16 Go", Processeur: "Core i7", "Clavier": "AZERTY" }, battery: 94, grade: 9, defects: 1 };

  it("écrit sa configuration dans l'ordre où on la compare", () => {
    expect(configOf(pc, [pc])).toEqual([["Processeur", "Core i7"], ["RAM", "16 Go"], ["Stockage", "1 To"], ["Couleur", "Noir"], ["Clavier", "AZERTY"]]);
  });

  it("le neuf et l'occasion ont les mêmes lignes : ce qu'on ne sait pas se voit", () => {
    const bare: DeviceOffer = { condition: "refurbished", price: 1, options: { Stockage: "1 To", Couleur: "Gris" } };
    const full: DeviceOffer = { condition: "new", price: 2, options: { Processeur: "Core i7", "Carte graphique": "NVIDIA GeForce RTX 4060", RAM: "16 Go", Stockage: "512 Go", Couleur: "Gris" } };
    expect(configOf(full, [bare, full])[1]).toEqual(["Carte graphique", "RTX 4060"]);
    expect(configOf(bare, [bare, full])).toEqual([["Processeur", null], ["Carte graphique", null], ["RAM", null], ["Stockage", "1 To"], ["Couleur", "Gris"]]);
    expect(configOf(bare, [bare, full]).map(([key]) => key)).toEqual(configOf(full, [bare, full]).map(([key]) => key));
  });

  it("la mémoire et le stockage se réduisent à leur taille", () => {
    const wordy: DeviceOffer = { condition: "refurbished", price: 1, options: { Processeur: "Core i7", RAM: "32Go DDR5 5600 MT/s", Stockage: "512 Go SSD + 1 To HDD" } };
    expect(configOf(wordy, [wordy])).toEqual([["Processeur", "Core i7"], ["RAM", "32 Go"], ["Stockage", "512 Go + 1 To"]]);
  });

  it("une tablette n'attend ni processeur ni RAM, et dit sa connectivité", () => {
    const tablet: DeviceOffer = { condition: "new", price: 1, options: { Stockage: "256 Go", "Connectivité": "Wi-Fi", Couleur: "Gris" } };
    expect(configOf(tablet, [tablet], "tablet")).toEqual([["Stockage", "256 Go"], ["Connectivité", "Wi-Fi"], ["Couleur", "Gris"]]);
    const sim: DeviceOffer = { condition: "refurbished", price: 1, options: { Stockage: "256 Go", SIM: "Une SIM", Couleur: "Gris" } };
    expect(configOf(sim, [tablet, sim], "tablet")[1]).toEqual(["Connectivité", "Une SIM"]);
  });

  it("ses puces ne disent plus que son état", () => {
    expect(stateChips(pc)).toEqual(["Batterie 94 %", "État 9/10", "1 défaut"]);
    expect(stateChips({ condition: "new", price: 1, options: { RAM: "16 Go" } })).toEqual([]);
  });
});
