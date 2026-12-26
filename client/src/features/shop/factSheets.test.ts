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

  it("écrit sous le processeur et la RAM ce qui les précise, et la mémoire vidéo avec sa carte", () => {
    const rows: SpecRow[] = [["Mémoire graphique", "8 Go"], ["Type de mémoire", "DDR5"], ["Processeur", "Core Ultra 7"], ["Détail du processeur", "16 cœurs"], ["RAM", "32 Go"], ["Carte graphique", "RTX 4060"]];
    const sheet = technicalSheet(rows, "laptop");
    expect(sheet.keys).toEqual([
      { label: "Processeur", value: "Core Ultra 7", detail: "16 cœurs" },
      { label: "RAM", value: "32 Go", detail: "DDR5" },
    ]);
    expect(outline(sheet)).toEqual([["Image", ["Carte graphique", "Mémoire vidéo (VRAM)"]]]);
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
