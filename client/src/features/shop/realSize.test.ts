import { describe, expect, it } from "vitest";
import { realSize } from "./realSize";

const of = (name: string, screen?: string) => ({ name, specs: screen ? [["Écran", screen] satisfies [string, string]] : [] });

// 25/12, idée de Mehdi : voir qu'un 18 Pro Max est plus grand qu'un 18 Pro.
describe("realSize", () => {
  it("suit la taille de l'écran, dans son rayon", () => {
    const phones = [of("iPhone 18 Pro Max", "6,9 pouces OLED"), of("iPhone 18 Pro", "6,3 pouces OLED"), of("iPhone 13 mini", "5,4 pouces")];
    expect(phones.map((one) => realSize(one, "phone"))).toEqual([1, 0.91, 0.78]);
    expect([realSize(of("Dell", "14 pouces FHD"), "laptop"), realSize(of("iPad mini", "8,3 pouces"), "tablet")]).toEqual([0.88, 0.64]);
  });

  it("un iPhone à bouton est plus grand que son écran", () => {
    // 138 mm de haut pour un iPhone 8, 163 mm pour un 18 Pro Max.
    expect(realSize(of("iPhone 8", "4,7 pouces"), "phone")).toBe(0.83);
    expect(realSize(of("iPhone SE (3e génération)", "4,7 pouces"), "phone")).toBe(0.83);
  });

  it("sans taille au Catalogue, la taille courante du rayon ; un très grand PC dépasse à peine", () => {
    expect([realSize(of("Huawei P60 pro"), "phone"), realSize(of("MagicBook 14", "FHD"), "laptop"), realSize(of("ROG G17", "18 pouces"), "laptop")]).toEqual([0.96, 0.88, 1.04]);
    expect(realSize(of("Coque"), "accessory")).toBe(1);
  });
});
