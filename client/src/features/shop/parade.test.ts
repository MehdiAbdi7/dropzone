import { describe, expect, it } from "vitest";
import type { Match } from "./deviceSearch";
import { hasParade, isParade, paradeOf, seriesAround } from "./parade";

const model = (name: string, brand: string, series: string | null, price = 1): Match => ({
  name,
  slug: name.toLowerCase(),
  maker: null,
  image: null,
  brand,
  series,
  offers: [{ condition: "new", price, options: {} }],
  stock: [],
});
const PRO = model("18 Pro", "iphone", "18", 300);
const MAX = model("18 Pro Max", "iphone", "18", 400);
const AIR = model("Air", "iphone", "17", 200);
const S26 = model("S26", "samsung", "s26", 350);
// L'ordre du Catalogue.
const ALL = [PRO, MAX, AIR, S26];
const names = (models: Match[]) => models.map(({ name }) => name);

describe("isParade", () => {
  it("vaut pour les smartphones, le neuf et l'occasion ensemble", () => {
    expect(isParade("phone", { condition: null })).toBe(true);
    expect(isParade("phone", { condition: "both" })).toBe(true);
    expect(isParade("phone", { condition: "new" })).toBe(false);
    expect(isParade("laptop", { condition: "both" })).toBe(false);
    expect(hasParade("laptop")).toBe(false);
  });
});

describe("paradeOf", () => {
  it("range les séries comme le Catalogue et leurs modèles selon le tri", () => {
    expect(names(paradeOf([MAX, S26, PRO, AIR], ALL, null))).toEqual(["18 Pro Max", "18 Pro", "Air", "S26"]);
    expect(names(paradeOf([MAX, S26, PRO, AIR], ALL, "price-desc"))).toEqual(["18 Pro Max", "18 Pro", "Air", "S26"]);
  });

  it("commence par la série la moins chère en prix croissant", () => {
    expect(names(paradeOf([AIR, PRO, S26, MAX], ALL, "price"))).toEqual(["Air", "18 Pro", "18 Pro Max", "S26"]);
  });

  it("ne mélange pas deux séries du même nom chez deux marques, et saute celles sans résultat", () => {
    const other = model("Autre 18", "honor", "18");
    expect(names(paradeOf([other, MAX], [PRO, MAX, AIR, other], null))).toEqual(["18 Pro Max", "Autre 18"]);
  });
});

describe("seriesAround", () => {
  it("donne la série où l'on est, et le premier modèle de ses deux voisines", () => {
    expect(seriesAround(ALL, MAX)).toEqual({ own: [PRO, MAX], before: null, after: AIR });
    expect(seriesAround(ALL, AIR)).toEqual({ own: [AIR], before: PRO, after: S26 });
    expect(seriesAround(ALL, S26)).toEqual({ own: [S26], before: AIR, after: null });
  });
});
