import { describe, expect, it } from "vitest";
import type { Variant } from "@/types/api";
import { groupByOrigin } from "./originChoice";

const unit = (reference: string, origin: string | null, more: Partial<Variant> = {}) =>
  ({ reference, origin, stock: 1, price: 115000, condition: "refurbished", options: { Stockage: "128 Go" }, ...more }) as Variant;
const refs = (groups: Variant[][]) => groups.map((group) => group.map((variant) => variant.reference));

describe("les occasions identiques, un choix d'origine", () => {
  it("réunit les mêmes appareils venus de pays différents, avec leurs quantités", () => {
    const groups = groupByOrigin([unit("A", "Europe", { stock: 3 }), unit("B", "Canada", { stock: 2 })]);
    expect(refs(groups)).toEqual([["A", "B"]]);
  });

  it("laisse à part ce qui diffère par autre chose : prix, stockage", () => {
    expect(refs(groupByOrigin([unit("A", "Europe"), unit("B", "Canada", { price: 120000 })]))).toEqual([["A"], ["B"]]);
    expect(refs(groupByOrigin([unit("A", "Europe"), unit("B", "Canada", { options: { Stockage: "256 Go" } })]))).toEqual([["A"], ["B"]]);
  });

  it("ne réunit pas deux appareils du même pays, ni ceux sans pays", () => {
    expect(refs(groupByOrigin([unit("A", "Europe"), unit("B", "Europe")]))).toEqual([["A"], ["B"]]);
    expect(refs(groupByOrigin([unit("A", null), unit("B", "Canada")]))).toEqual([["A"], ["B"]]);
  });
});
