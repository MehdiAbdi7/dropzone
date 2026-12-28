import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { brandLook, hasLogo, withoutBrand } from "./brandLogos";

describe("brandLook", () => {
  it("connaît les vraies proportions de chaque dessin", () => {
    for (const file of readdirSync("public/brands")) {
      const [, , width, height] = /viewBox="([^"]+)"/.exec(readFileSync(`public/brands/${file}`, "utf8"))![1].split(" ").map(Number);
      expect(brandLook(file.replace(".svg", ""))?.ratio, file).toBeCloseTo(width / height, 2);
    }
  });
  it("donne à une gamme le logo de son fabricant", () => {
    expect(brandLook("iPhone")?.file).toBe("/brands/apple.svg");
    expect(brandLook("macbook")?.file).toBe("/brands/apple.svg");
    expect(brandLook("Surface")?.file).toBe("/brands/microsoft.svg");
  });
  it("prend le logo choisi dans la bibliothèque pour un nom inconnu", () => {
    expect(brandLook("Buds")).toBeNull();
    expect(brandLook("Buds", "/brands/xiaomi.svg")?.file).toBe("/brands/xiaomi.svg");
    expect(brandLook("Buds", "https://res.cloudinary.com/x/buds.webp")).toBeNull();
  });
  it("ne prend pas un type d'accessoire ou un nom de modèle pour une marque", () => {
    for (const name of ["Chargeurs", "iPhone 18 Pro Max", "Autres", "", "constructor"]) expect(brandLook(name), name).toBeNull();
  });
  it("répète le nom à côté d'un symbole, pas d'un logo écrit", () => {
    expect(["iPhone", "HP", "Huawei"].map((name) => brandLook(name)?.named)).toEqual([false, false, false]);
    expect(["Samsung", "Lenovo", "vivo"].map((name) => brandLook(name)?.named)).toEqual([true, true, true]);
  });
});

describe("withoutBrand", () => {
  it("enlève la marque en tête du nom seulement", () => {
    expect(withoutBrand("Samsung Galaxy S25", "Samsung")).toBe("Galaxy S25");
    expect(withoutBrand("Galaxy S25", "Samsung")).toBe("Galaxy S25");
    expect(withoutBrand("Samsungo 5", "Samsung")).toBe("Samsungo 5");
  });
});

describe("hasLogo", () => {
  it("trouve le logo d'après le nom quand la base n'en a pas (Redmi, 28/12)", () => {
    expect(hasLogo("Redmi", null)).toBe(true);
  });
  it("accepte une image envoyée par le gérant, et rien d'autre pour une marque inconnue", () => {
    expect(hasLogo("Marque inconnue", "https://res.cloudinary.com/x/logo.webp")).toBe(true);
    expect(hasLogo("Marque inconnue", null)).toBe(false);
  });
});
