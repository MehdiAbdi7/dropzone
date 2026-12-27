import { describe, expect, it } from "vitest";
import { cpuLevel, gpuLevel, proposeTier } from "./usageTiers.js";

const config = (cpu: string, ram: string, gpu: string | null = null, weight: string | null = null) => ({ cpu, ram, gpu, weight });

describe("la gamme proposée d'une configuration", () => {
  it("lit le processeur et la carte, comme ils sont écrits", () => {
    expect(["Intel Core i5-1135G7", "Intel Core i7-11800H", "Intel Core Ultra 5 228V", "Intel Core 5 120U", "AMD Ryzen 7 PRO 7840U", "Intel Celeron N4500", "Apple M4 Max 14 cœurs", "Apple M2 8 cœurs"].map(cpuLevel)).toEqual([2, 3, 2, 2, 3, 1, 3, 2]);
    expect(cpuLevel("Intel Core i7-8665U")).toBe(2);
    expect(["Iris Xe", "Radeon 780M", "Quadro T1000 4 Go", "GTX 1650 Ti 4 Go", "RTX 4050 6 Go", "RTX 4070 8 Go"].map(gpuLevel)).toEqual([0, 0, 1, 1, 2, 3]);
  });

  it("juge le jeu sur la carte seule", () => {
    expect(proposeTier("Gaming", config("Intel Core i7-11800H", "32 Go", "RTX 3050 4 Go"))).toBe("milieu de gamme");
    expect(proposeTier("Gaming", config("Intel Core i5-1235U", "16 Go", "Iris Xe"))).toBe("entrée de gamme");
  });

  it("juge le reste sur le processeur et la RAM", () => {
    expect(proposeTier("Études et bureautique", config("Intel Core i5-1135G7", "8 Go"))).toBe("entrée de gamme");
    expect(proposeTier("Développement", config("Intel Core i7-12650HX", "32 Go"))).toBe("haut de gamme");
    expect(proposeTier("Montage vidéo et photo", config("Apple M4 Max 14 cœurs", "36 Go"))).toBe("haut de gamme");
    expect(proposeTier("3D et architecture", config("Intel Core i7-1165G7", "16 Go", "Iris Xe"))).toBe("entrée de gamme");
  });

  it("ne propose rien quand il manque l'information", () => {
    expect(proposeTier("Léger et autonome", config("Intel Core i5-1235U", "16 Go"))).toBeNull();
    expect(proposeTier("Développement", { cpu: null, ram: "16 Go", gpu: null, weight: null })).toBeNull();
  });
});
