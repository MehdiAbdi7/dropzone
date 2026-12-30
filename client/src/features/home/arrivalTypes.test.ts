import { describe, expect, it } from "vitest";
import type { ProductCard } from "@/types/api";
import { ARRIVALS_SHOWN, arrivalsShown, stripOn } from "./arrivalTypes";

const card = (name: string, inStock = true, brand: string | null = null) => ({ slug: name, name, inStock, brand }) as ProductCard;
const names = (cards: ProductCard[]) => arrivalsShown(cards).map(({ name }) => name);

// 25/12, signalé par Mehdi : avec quatre tablettes en stock, l'onglet Tablettes ne défilait plus.
describe("stripOn", () => {
  it("fait défiler dès quatre appareils partout, et dès trois sur téléphone", () => {
    expect([1, 2, 3, 4, 12].map(stripOn)).toEqual(["nowhere", "nowhere", "phone", "everywhere", "everywhere"]);
  });
});

describe("arrivalsShown", () => {
  it("écarte les copies, quelle que soit l'écriture, et garde l'original", () => {
    expect(names([card("Air Pods 5 ( Copie )"), card("Coque MagSafe (copie)"), card("Air Pods 5")])).toEqual(["Air Pods 5"]);
  });

  it("ne confond pas un mot qui commence pareil", () => {
    expect(names([card("Support Copieur")])).toEqual(["Support Copieur"]);
  });

  it("garde un seul article par modèle, le dernier arrivé en stock", () => {
    const lot = [
      { ...card("iPhone 15", false), arrivalColor: "Rose" },
      { ...card("iPhone 15"), arrivalColor: "Jaune" },
      { ...card("iPhone 15"), arrivalColor: "Vert" },
      card("iPhone 16"),
    ];
    expect(arrivalsShown(lot).map(({ name, arrivalColor }) => [name, arrivalColor])).toEqual([["iPhone 15", "Jaune"], ["iPhone 16", undefined]]);
  });

  it("écarte un produit en rupture", () => {
    expect(names([card("Câble", false), card("Bloc chargeur")])).toEqual(["Bloc chargeur"]);
  });

  it("montre au plus trois produits par sous-catégorie, à la suite", () => {
    const cards = [
      card("Verre 1", true, "Verres"),
      card("Coque 1", true, "Coques"),
      card("Verre 2", true, "Verres"),
      card("Verre 3", true, "Verres"),
      card("Verre 4", true, "Verres"),
      card("Coque 2", true, "Coques"),
    ];
    expect(arrivalsShown(cards, true).map(({ name }) => name)).toEqual(["Verre 1", "Verre 2", "Verre 3", "Coque 1", "Coque 2"]);
  });

  it("garde l'ordre et s'arrête au nombre de cartes prévu", () => {
    const many = Array.from({ length: ARRIVALS_SHOWN + 5 }, (_, index) => card(`Produit ${index}`));
    expect(names(many)).toEqual(many.slice(0, ARRIVALS_SHOWN).map(({ name }) => name));
  });
});
