import { describe, expect, it } from "vitest";
import { shortSpecs } from "./shortSpecs";

const values = (specs: [string, string][]) => shortSpecs(specs).map(({ value }) => value);
const chip = (text: string) => shortSpecs([["Puce", text]]).flatMap(({ value, label }) => [value, label]);

describe("shortSpecs", () => {
  it("résume un iPhone, prise comprise", () => {
    expect(
      shortSpecs([
        ["Écran", "6,9 pouces OLED Super Retina XDR avec ProMotion"],
        ["Puce", "A20 Pro"],
        ["Appareil photo", "Triple Fusion : principal, ultra grand-angle et téléobjectif 48 Mpx, télé 4× optique"],
        ["Batterie", "Jusqu'à 45 h de lecture vidéo"],
        ["Connecteur", "USB-C"],
      ]),
    ).toEqual([
      { key: "Écran", label: "Écran", value: "6,9″" },
      { key: "Puce", label: "Puce", value: "A20 Pro" },
      { key: "Appareil photo", label: "Photo", value: "48 Mpx" },
      { key: "Batterie", label: "Batterie", value: "45 h" },
      { key: "Connecteur", label: "Prise", value: "USB-C" },
    ]);
  });

  it("résume un PC : seulement ce qu'aucune configuration ne change, et son usage", () => {
    const specs: [string, string][] = [["Écran", "15,6 pouces Full HD"], ["Usage", "Études et bureautique · Gaming"], ["Ports", "USB-C, HDMI"], ["Système", "Windows 11 Home"], ["Autonomie", "8 h"], ["Poids", "1,7 kg"]];
    expect(shortSpecs(specs, "", true).map((one) => one.value)).toEqual(["15,6″", "1,7 kg", "USB-C · HDMI", "Études · Gaming"]);
  });

  it("ne dit rien de prises qui n'apprennent rien", () => {
    expect(shortSpecs([["Ports", "USB-A"]], "", true)).toEqual([]);
  });

  it("garde la première puce, sans le détail des régions", () => {
    expect(chip("Exynos 2600 (Europe / International) ou Snapdragon 8 Elite Gen 5 (selon les régions)")).toEqual(["2600", "Exynos"]);
    expect(chip("MediaTek Helio G99 (LTE) ou Dimensity 6100+ (5G)")).toEqual(["G99", "Helio"]);
    expect(chip("A16 Bionic")).toEqual(["A16", "Puce"]);
  });

  it("met la marque de la puce dessous, pour des colonnes de la même largeur", () => {
    expect(chip("Snapdragon 8 Elite Gen 5")).toEqual(["8 Elite Gen 5", "Snapdragon"]);
    expect(chip("Snapdragon 8 Elite for Galaxy")).toEqual(["8 Elite", "Snapdragon"]);
    expect(chip("A20 Pro")).toEqual(["A20 Pro", "Puce"]);
    expect(chip("Snapdragon")).toEqual(["Snapdragon", "Puce"]);
  });

  it("garde le capteur principal et la batterie en mAh", () => {
    expect(values([["Appareil photo", "50 Mpx principal, 200 Mpx téléobjectif"], ["Batterie", "4 900 mAh (charge rapide 45 W)"]])).toEqual(["50 Mpx", "4 900 mAh"]);
  });

  it("laisse entier un texte écrit autrement, et ignore ce qui manque", () => {
    expect(values([["Écran", "Grand écran"]])).toEqual(["Grand écran"]);
    expect(shortSpecs([])).toEqual([]);
  });
});
