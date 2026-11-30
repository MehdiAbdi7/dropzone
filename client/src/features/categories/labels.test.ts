import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";
import { categoryCaption, countLabel } from "./labels";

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
