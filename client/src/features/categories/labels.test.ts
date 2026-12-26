import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";
import { categoryCaption, countLabel, topBrands } from "./labels";

describe("countLabel", () => {
  it("compte des modèles pour les appareils et des produits pour le reste", () => {
    expect(countLabel("laptop", 127)).toBe("127 modèles");
    expect(countLabel("phone", 1)).toBe("1 modèle");
    expect(countLabel("accessory", 12)).toBe("12 produits");
    expect(countLabel("accessory", 1)).toBe("1 produit");
  });
});

// La ligne sous le nom d'une carte de la Boutique (30/11).
describe("categoryCaption", () => {
  it("dit le nombre et le prix de départ", () => {
    expect(categoryCaption({ kind: "phone", productCount: 38, minPrice: 38_000 })).toEqual({ count: "38 modèles", from: `dès ${formatPrice(38_000)}` });
    expect(categoryCaption({ kind: "accessory", productCount: 1, minPrice: 2_500 })).toEqual({ count: "1 produit", from: `dès ${formatPrice(2_500)}` });
  });

  it("n'invente pas de prix quand il est inconnu", () => {
    expect(categoryCaption({ kind: "laptop", productCount: 12, minPrice: null })).toEqual({ count: "12 modèles", from: null });
  });

  it("n'a rien à dire d'une catégorie vide", () => {
    expect(categoryCaption({ kind: "tablet", productCount: 0, minPrice: null })).toBeNull();
  });
});

describe("topBrands", () => {
  const brand = (slug: string, productCount: number) => ({ name: slug, slug, logoUrl: null, productCount });

  it("garde les marques les plus fournies et compte les autres", () => {
    const result = topBrands([brand("hp", 4), brand("asus", 30), brand("acer", 0), brand("lenovo", 12), brand("dell", 9), brand("msi", 2)], 3);
    expect(result.shown.map((b) => b.slug)).toEqual(["asus", "lenovo", "dell"]);
    expect(result.more).toBe(2);
  });

  it("écrit la dernière au lieu de « +1 »", () => {
    expect(topBrands([brand("HP", 9), brand("Dell", 8), brand("Acer", 7), brand("MSI", 6)], 3)).toMatchObject({ shown: [{}, {}, {}, {}], more: 0 });
  });

  it("tient sur une ligne, même avec beaucoup de longs noms", () => {
    const names = ["Chargeurs", "Incassable Écran", "Coques", "Écouteurs sans fil", "Supports de voiture magnétiques", "Câbles", "Batteries externes", "Montres connectées"];
    const result = topBrands(names.map((name, index) => brand(name, 20 - index)), 3);
    expect(result.shown.map((b) => b.name)).toEqual(["Chargeurs", "Incassable Écran"]);
    expect(result.more).toBe(6);
    // Un nom trop long pour la ligne : lui seul, plutôt que rien.
    expect(topBrands([brand("x".repeat(60), 3), brand("Coques", 2)], 3)).toMatchObject({ shown: [{}], more: 1 });
  });

  it("ne montre jamais une marque sans produit", () => {
    expect(topBrands([brand("apple", 0)], 3)).toEqual({ shown: [], more: 0 });
  });
});
