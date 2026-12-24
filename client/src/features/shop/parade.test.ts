import { describe, expect, it } from "vitest";
import type { Match } from "./deviceSearch";
import { isParade, placeOf, seriesAround } from "./parade";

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

describe("seriesAround", () => {
  it("donne les deux séries d'à côté, par leur premier modèle, dans l'ordre où le tri les fait apparaître", () => {
    expect(seriesAround(ALL, MAX)).toEqual({ before: null, after: S26 });
    expect(seriesAround(ALL, S26)).toEqual({ before: MAX, after: AIR });
    expect(seriesAround(ALL, AIR)).toEqual({ before: S26, after: null });
  });

  it("reste juste au milieu d'une série que le tri a coupée en deux", () => {
    expect(seriesAround(ALL, PRO)).toEqual({ before: null, after: S26 });
  });

  it("ne mélange pas deux séries du même nom chez deux marques", () => {
    const other = model("Autre 18", "honor", "18");
    expect(seriesAround([MAX, other], MAX)).toEqual({ before: null, after: other });
  });
});
