import { describe, expect, it } from "vitest";
import type { Match } from "./deviceSearch";
import { isParade, placeOf, stepName } from "./parade";

const model = (name: string, brand: string, series: string | null, price = 1): Match => ({
  name,
  slug: name.toLowerCase(),
  maker: null,
  image: null,
  brand,
  series,
  offers: [{ condition: "new", price, options: {} }],
  stock: [],
  budget: null,
});
const PRO = model("18 Pro", "iphone", "18", 300);
const MAX = model("18 Pro Max", "iphone", "18", 400);
const AIR = model("Air", "iphone", "17", 200);
const S26 = model("S26", "samsung", "s26", 350);
// Du plus cher au moins cher.
const ALL = [MAX, S26, PRO, AIR];

describe("isParade", () => {
  it("vaut pour le neuf et l'occasion ensemble ; un seul état se voit par cartes", () => {
    expect([null, "new" as const, "refurbished" as const].map((condition) => isParade({ condition }))).toEqual([true, false, false]);
  });
});

describe("placeOf", () => {
  it("donne la page du modèle demandé, la première s'il n'est plus là", () => {
    expect([placeOf(ALL, "18 pro"), placeOf(ALL, "vendu")]).toEqual([3, 1]);
  });
});

// 25/12, idée de Mehdi : une flèche seule ne dit pas où elle mène.
describe("stepName", () => {
  const samsung = { name: "Samsung Galaxy S24", maker: "Samsung" };

  it("écrit le modèle voisin sans sa marque, déjà affichée, et garde celle d'une autre marque", () => {
    expect(stepName({ name: "Samsung Galaxy S24 Ultra", maker: "Samsung" }, samsung)).toBe("Galaxy S24 Ultra");
    expect(stepName({ name: "Xiaomi 14", maker: "Xiaomi" }, samsung)).toBe("Xiaomi 14");
    expect(stepName({ name: "iPhone Air", maker: null }, { maker: null })).toBe("iPhone Air");
  });

  it("raccourcit les pouces, pour que l'année d'un MacBook reste lisible", () => {
    expect(stepName({ name: "MacBook Pro 15 pouces Intel (2018)", maker: "Apple" }, { maker: "Apple" })).toBe("MacBook Pro 15″ Intel (2018)");
  });
});
