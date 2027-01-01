import { describe, expect, it } from "vitest";
import type { DeviceOffer } from "@/types/api";
import { configOf, nameUnits, unitChips } from "./variantNames";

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
  const one = (label: string, options: Record<string, string> = {}, limitations?: string[]) => ({ label, offer: { condition: "new" as const, price: 1, options: { Couleur: "Noir", Stockage: "256 Go", ...options }, limitations } });
  const chips = (...choices: ReturnType<typeof one>[]) => choices.map((choice) => unitChips(choice, choices, "phone"));

  it("un appareil seul : sa description, sans la RAM", () => {
    expect(chips(one("256 Go", { RAM: "8 Go" }))).toEqual([["256 Go"]]);
  });

  it("le stockage déjà écrit sur la puce ne se répète pas", () => {
    expect(chips(one("256 Go"), one("128 Go", { Stockage: "128 Go" }))).toEqual([[], []]);
  });

  it("la RAM, quand c'est elle qui diffère", () => {
    expect(chips(one("Variante 1", { RAM: "16 Go" }), one("Variante 2", { RAM: "32 Go" }))).toEqual([["RAM 16 Go"], ["RAM 32 Go"]]);
  });

  it("une limitation commune aux deux se lit quand même", () => {
    expect(chips(one("Variante 1", {}, ["Wi-Fi seulement"]), one("Variante 2", {}, ["Wi-Fi seulement"]))).toEqual([["Wi-Fi seulement"], ["Wi-Fi seulement"]]);
  });

  it("un stockage absent du Catalogue se dit, au lieu de laisser une carte vide", () => {
    expect(chips(one("Variante 1", { Stockage: "" }))).toEqual([["Stockage non précisé"]]);
  });
});

describe("un PC", () => {
  const pc: DeviceOffer = { condition: "refurbished", price: 1, options: { Stockage: "1 To", Couleur: "Noir", RAM: "16 Go", Processeur: "Core i7", Clavier: "AZERTY" } };

  it("écrit sa configuration dans l'ordre où on la compare", () => {
    expect(configOf(pc, [pc])).toEqual([["Processeur", "Core i7"], ["RAM", "16 Go"], ["Stockage", "1 To"], ["Clavier", "AZERTY"]]);
  });

  it("le neuf et l'occasion ont les mêmes lignes : ce qu'on ne sait pas se voit", () => {
    const bare: DeviceOffer = { condition: "refurbished", price: 1, options: { Stockage: "1 To", Couleur: "Gris" } };
    const full: DeviceOffer = { condition: "new", price: 2, options: { Processeur: "Core i7", "Carte graphique": "NVIDIA GeForce RTX 4060", RAM: "16 Go", Stockage: "512 Go", Couleur: "Gris" } };
    expect(configOf(full, [bare, full])[1]).toEqual(["Carte graphique", "RTX 4060"]);
    expect(configOf(bare, [bare, full])).toEqual([["Processeur", null], ["Carte graphique", null], ["RAM", null], ["Stockage", "1 To"]]);
    expect(configOf(bare, [bare, full]).map(([key]) => key)).toEqual(configOf(full, [bare, full]).map(([key]) => key));
  });

  it("le stockage se réduit à sa taille, la RAM garde son type et sa vitesse", () => {
    const wordy: DeviceOffer = { condition: "refurbished", price: 1, options: { Processeur: "Core i7", RAM: "32 Go DDR5 5600 MHz", Stockage: "512 Go SSD + 1 To HDD" } };
    expect(configOf(wordy, [wordy])).toEqual([["Processeur", "Core i7"], ["RAM", "32 Go DDR5 5600 MHz"], ["Stockage", "512 Go + 1 To"]]);
  });

  it("une tablette n'attend ni processeur ni RAM, et dit sa connectivité", () => {
    const tablet: DeviceOffer = { condition: "new", price: 1, options: { Stockage: "256 Go", "Connectivité": "Wi-Fi", Couleur: "Gris" } };
    expect(configOf(tablet, [tablet], "tablet")).toEqual([["Stockage", "256 Go"], ["Connectivité", "Wi-Fi"]]);
    const sim: DeviceOffer = { condition: "refurbished", price: 1, options: { Stockage: "256 Go", SIM: "Une SIM", Couleur: "Gris" } };
    expect(configOf(sim, [tablet, sim], "tablet")[1]).toEqual(["Connectivité", "Une SIM"]);
  });
});
