import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM } from "@/config/shipping";
import { STORE_INFO } from "@/config/storeInfo";
import { deliverySheet, paperRows, type Sheet, splitValue, technicalSheet } from "./factSheets";
import type { SpecRow } from "./specRows";

const outline = ({ groups }: Sheet) => groups.map(({ title, rows }) => [title, rows.map(([label]) => label)]);

describe("splitValue", () => {
  it.each([
    ["Écran", "6,9 pouces OLED Super Retina XDR avec ProMotion", "6,9 pouces", "OLED Super Retina XDR avec ProMotion"],
    ["Écran", "6,83 pouces AMOLED, 144 Hz", "6,83 pouces", "AMOLED, 144 Hz"],
    ["Écran", "14 WUXGA", "14 pouces", "WUXGA"],
    ["Écran", "15,6", "15,6 pouces", undefined],
    ["Écran", "FHD", "FHD", undefined],
    ["Stockage", "512 Go", "512 Go", undefined],
    ["Stockage", "512 Go SSD + 1 To HDD", "512 Go", "SSD + 1 To HDD"],
    ["Puce", "Snapdragon 8 Gen 3 for Galaxy", "Snapdragon 8 Gen 3", "for Galaxy"],
    ["Puce", "Exynos 2100 (Europe); Snapdragon 888 selon la région", "Exynos 2100", "(Europe); Snapdragon 888 selon la région"],
    ["Processeur", "Apple M4 Max 14 cœurs", "Apple M4 Max", "14 cœurs"],
    ["Processeur", "Intel Core i7-11800H", "Intel Core i7-11800H", undefined],
  ])("%s : %s", (label, text, value, detail) => {
    const [name, rest] = splitValue(label, text);
    expect([name, rest]).toEqual([value, detail]);
  });
});

describe("technicalSheet", () => {
  it("met l'essentiel d'un téléphone en grand, le reste par familles, l'inconnu à la fin", () => {
    const rows: SpecRow[] = [["Stylet", "Fourni"], ["Réseau", "5G"], ["Stockage", "256 Go"], ["Batterie", "5 000 mAh"], ["Garantie", "6 mois"], ["Puce", "A20 Pro"]];
    const sheet = technicalSheet(rows, "phone");
    expect(sheet.keys?.map(({ label }) => label)).toEqual(["Puce", "Stockage"]);
    expect(outline(sheet)).toEqual([
      ["Photo et autonomie", ["Batterie"]],
      ["Connexions et système", ["Réseau"]],
      ["Et aussi", ["Stylet"]],
    ]);
  });

  it("écrit sous le processeur et la RAM ce qui les précise, et la mémoire vidéo dans sa carte", () => {
    const rows: SpecRow[] = [["Mémoire graphique", "8 Go"], ["Type de mémoire", "DDR5"], ["Processeur", "Core Ultra 7"], ["Détail du processeur", "16 cœurs"], ["RAM", "32 Go"], ["Carte graphique", "RTX 4060"]];
    const sheet = technicalSheet(rows, "laptop");
    expect(sheet.keys).toEqual([
      { label: "Carte graphique", value: "RTX 4060 8 Go", detail: undefined },
      { label: "Processeur", value: "Core Ultra 7", detail: "16 cœurs" },
      { label: "RAM", value: "32 Go", detail: "DDR5" },
    ]);
    expect(outline(sheet)).toEqual([]);
  });

  it("range la caméra avant avec les photos, et le format à part", () => {
    const rows: SpecRow[] = [["Dimensions", "150 × 71,9 × 8,75 mm"], ["Poids", "204 g"], ["Caméra avant", "18 Mpx"], ["Résistance à l'eau", "IP68"], ["Appareil photo", "48 Mpx"]];
    expect(outline(technicalSheet(rows, "phone"))).toEqual([
      ["Photo et autonomie", ["Appareil photo", "Caméra avant"]],
      ["Format et résistance", ["Résistance à l'eau", "Poids", "Dimensions"]],
    ]);
  });

  it("ne perd pas une précision dont la caractéristique manque", () => {
    expect(outline(technicalSheet([["Type de mémoire", "DDR5"]], "laptop"))).toEqual([["Et aussi", ["Type de mémoire"]]]);
  });

  it("garde un accessoire en un seul groupe, sans rien en grand", () => {
    const sheet = technicalSheet([["Puissance", "45 W"], ["Autonomie", "8 h"]], "accessory");
    expect(sheet.keys).toEqual([]);
    expect(sheet.groups).toHaveLength(1);
  });
});

describe("deliverySheet", () => {
  const keyOf = (sheet: Sheet, label: string) => String(sheet.keys?.find((key) => key.label === label)?.value).replaceAll("\u00a0", " ");
  const rowOf = (sheet: Sheet, label: string) => String(sheet.groups[0].rows.find(([name]) => name === label)?.[1]).replaceAll("\u00a0", " ");

  it("offre les frais à partir du seuil, les annonce en dessous", () => {
    expect(keyOf(deliverySheet(FREE_SHIPPING_FROM, "phone"), "Frais de livraison")).toBe("Offerts");
    expect(keyOf(deliverySheet(FREE_SHIPPING_FROM - 1, "phone"), "Frais de livraison")).toMatch(/600/);
  });

  it("donne le numéro du bon rayon", () => {
    expect(rowOf(deliverySheet(1, "laptop"), "Une question ?")).toBe(STORE_INFO.phones.laptops);
    expect(rowOf(deliverySheet(1, "phone"), "Une question ?")).toBe(STORE_INFO.phones.smartphones);
  });

  it("met la garantie d'un neuf en grand, sa référence avec le reste", () => {
    const sheet = deliverySheet(1, "phone", paperRows([["Référence", "A1"], ["Stockage", "1 To"], ["Garantie", "12 mois"]]));
    expect(keyOf(sheet, "Garantie")).toBe("12 mois");
    expect(rowOf(sheet, "Référence")).toBe("A1");
  });
});

describe("la carte graphique d'un PC", () => {
  it("dédiée, elle passe en tête avec sa mémoire, sans ligne à part", () => {
    const sheet = technicalSheet([["Processeur", "AMD Ryzen 9"], ["Carte graphique", "RTX 3080 8 Go"], ["Mémoire graphique", "8 Go GDDR6"]], "laptop");
    expect(sheet.keys?.map(({ label, value }) => [label, value])).toEqual([["Carte graphique", "RTX 3080 8 Go"], ["Processeur", "AMD Ryzen 9"]]);
    expect(sheet.groups).toEqual([]);
  });

  it("écrit le graphique intégré dessous, sans bloc à part", () => {
    const sheet = technicalSheet([["Carte graphique", "RTX 3080 8 Go"], ["Graphique intégré", "AMD Radeon Graphics"]], "laptop");
    expect(sheet.keys?.[0].detail).toBe("Intégré : AMD Radeon Graphics");
    expect(sheet.groups).toEqual([]);
  });

  it("la prend dans la ligne à part quand son nom ne la dit pas", () => {
    expect(technicalSheet([["Carte graphique", "RTX 4050"], ["Mémoire graphique", "6 Go GDDR6"]], "laptop").keys?.[0].value).toBe("RTX 4050 6 Go");
  });

  it("intégrée, elle reste avec les autres", () => {
    const sheet = technicalSheet([["Processeur", "Intel Core i5"], ["Carte graphique", "Iris Xe"]], "laptop");
    expect(sheet.keys?.map(({ label }) => label)).toEqual(["Processeur"]);
    expect(sheet.groups[0].rows).toEqual([["Carte graphique", "Iris Xe"]]);
  });
});
