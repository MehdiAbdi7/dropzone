import { describe, expect, it } from "vitest";
import { shortSpecs } from "./shortSpecs";

const values = (specs: [string, string][]) => shortSpecs(specs).map(({ value }) => value);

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

  it("résume un PC : son écran, son usage et son système, sans les ports", () => {
    expect(values([["Écran", "15,6 pouces Full HD"], ["Usage", "Bureautique et usage familial"], ["Ports", "USB-C, HDMI"], ["Système", "Windows 11 Home"]])).toEqual(["15,6″", "Bureautique", "Windows 11"]);
  });

  it("garde la première puce, sans le détail des régions", () => {
    expect(values([["Puce", "Exynos 2600 (Europe / International) ou Snapdragon 8 Elite Gen 5 (selon les régions)"]])).toEqual(["Exynos 2600"]);
    expect(values([["Puce", "Snapdragon 8 Elite for Galaxy"]])).toEqual(["Snapdragon 8 Elite"]);
    expect(values([["Puce", "MediaTek Helio G99 (LTE) ou Dimensity 6100+ (5G)"]])).toEqual(["Helio G99"]);
    expect(values([["Puce", "A16 Bionic"]])).toEqual(["A16"]);
  });

  it("garde le capteur principal et la batterie en mAh", () => {
    expect(values([["Appareil photo", "50 Mpx principal, 200 Mpx téléobjectif"], ["Batterie", "4 900 mAh (charge rapide 45 W)"]])).toEqual(["50 Mpx", "4 900 mAh"]);
  });

  it("laisse entier un texte écrit autrement, et ignore ce qui manque", () => {
    expect(values([["Écran", "Grand écran"]])).toEqual(["Grand écran"]);
    expect(shortSpecs([])).toEqual([]);
  });
});
