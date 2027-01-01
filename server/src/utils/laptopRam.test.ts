import { describe, expect, it } from "vitest";
import { STOCK_LAPTOPS } from "../scripts/fill-new/stockLaptops.js";
import { withDeviceRam } from "./deviceRam.js";
import { isFullRam, LAPTOP_RAM, laptopRam } from "./laptopRam.js";

describe("RAM des PC", () => {
  it("propose des valeurs toutes complètes, sans doublon, de la plus petite à la plus grande", () => {
    expect(LAPTOP_RAM.filter((label) => !isFullRam(label))).toEqual([]);
    expect(new Set(LAPTOP_RAM).size).toBe(LAPTOP_RAM.length);
    expect([LAPTOP_RAM[0], LAPTOP_RAM.at(-1)]).toEqual(["4 Go DDR4 3200 MHz", "128 Go mémoire unifiée"]);
  });

  it("écrit de la même façon ce que le magasin tape", () => {
    expect(["32Go DDR5 5600 MT/s", "16 Go DDR5 4800MT/s", "16GB lpddr5x-8533", "8 go ddr4 2667", "16 Go"].map(laptopRam)).toEqual([
      "32 Go DDR5 5600 MHz", "16 Go DDR5 4800 MHz", "16 Go LPDDR5X 8533 MHz", "8 Go DDR4 2666 MHz", "16 Go",
    ]);
    expect(["16 Go", "16 Go DDR5", undefined].map((ram) => isFullRam(ram))).toEqual([false, false, false]);
  });

  it("a dans sa liste chaque type relevé sur les PC en stock", () => {
    const types = STOCK_LAPTOPS.flatMap(({ specs }) => specs["Type de mémoire"] ?? []).filter((type) => isFullRam(`16 Go ${type}`));
    expect(types.filter((type) => !LAPTOP_RAM.includes(`16 Go ${type}`))).toEqual([]);
  });
});

describe("RAM des téléphones et tablettes", () => {
  it("se met toute seule selon le modèle et son stockage, et corrige une valeur fausse", () => {
    expect(withDeviceRam("phone", "iPhone 15", { Stockage: "128 Go", RAM: "8 Go" })).toEqual({ Stockage: "128 Go", RAM: "6 Go" });
    expect(withDeviceRam("phone", "Galaxy S22 Ultra", { Stockage: "256 Go" }).RAM).toBe("12 Go");
  });
  it("laisse un modèle inconnu et un PC comme ils sont", () => {
    expect(withDeviceRam("phone", "Inconnu", { RAM: "8 Go" })).toEqual({ RAM: "8 Go" });
    expect(withDeviceRam("laptop", "iPhone 15", { RAM: "16 Go" })).toEqual({ RAM: "16 Go" });
  });
});
