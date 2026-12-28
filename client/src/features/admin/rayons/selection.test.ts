import { describe, expect, it } from "vitest";
import { ALL, blockedBy, readSelection, selectionHref, levelUp } from "./selection";

describe("le rayon ouvert", () => {
  it("fait l'aller-retour par l'adresse", () => {
    const selection = { category: "smartphones", brand: 2, series: 11, maker: null };
    const href = selectionHref(selection);
    expect(href).toBe("/admin/produits?categorie=smartphones&marque=2&serie=11");
    expect(readSelection(new URLSearchParams(href.split("?")[1]))).toEqual(selection);
    expect(selectionHref(ALL)).toBe("/admin/produits");
  });

  it("ne laisse supprimer qu'un rayon vide", () => {
    expect(blockedBy({})).toBe("Vérification…");
    expect(blockedBy({ products: 12, series: 3 })).toBe("12 produits dedans");
    expect(blockedBy({ products: 0, series: 1 })).toBe("1 série dedans");
    expect(blockedBy({ products: 0 })).toBeNull();
  });
});

describe("levelUp", () => {
  it("remonte d'un niveau : série ou marque d'accessoire, puis marque, puis catégorie", () => {
    const serie = { category: "smartphones", brand: 2, series: 7, maker: null };
    const brand = levelUp(serie)!;
    expect(brand).toEqual({ category: "smartphones", brand: 2, series: null, maker: null });
    expect(levelUp(brand)).toEqual({ category: "smartphones", brand: null, series: null, maker: null });
    expect(levelUp(levelUp(brand)!)).toEqual(ALL);
    expect(levelUp({ category: "accessoires", brand: 2, series: null, maker: 4 })?.maker).toBeNull();
  });

  it("ne propose rien au premier niveau", () => {
    expect(levelUp(ALL)).toBeNull();
  });
});
