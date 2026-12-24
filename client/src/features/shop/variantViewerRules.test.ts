import { describe, expect, it } from "vitest";
import type { ProductDetail, Variant } from "@/types/api";
import { deckOf, mainPhoto, startDeck, usesVariantViewer, variantLine, variantSearch, variantTitle } from "./variantViewerRules";

const variant = (reference: string, over: Partial<Variant> = {}): Variant =>
  ({ reference, options: {}, price: 100, stock: 1, condition: "refurbished", ...over }) as Variant;

const laptop = (variants: Variant[], over: Partial<ProductDetail> = {}): ProductDetail =>
  ({ category: { name: "PC", slug: "pc", kind: "laptop" }, images: [], colors: [], variants, ...over }) as ProductDetail;

const stock = [
  variant("o-cher", { price: 300, options: { Couleur: "Gris" } }),
  variant("o-pas-cher", { price: 100, options: { Couleur: "Noir" } }),
  variant("o-vendu", { price: 50, stock: 0 }),
  variant("n", { condition: "new", price: 500, options: { Couleur: "Gris" } }),
];

describe("qui a la visionneuse", () => {
  const by = (kind: string, colors: ProductDetail["colors"]) => usesVariantViewer(laptop([], { category: { name: "C", slug: "c", kind } as ProductDetail["category"], colors }));

  it("les PC et les tablettes la parcourent par variantes, les smartphones par couleurs", () => {
    const colors = [{ name: "Noir", photoUrl: null }];
    expect(["laptop", "tablet", "phone", "watch"].map((kind) => by(kind, colors))).toEqual([true, true, false, false]);
  });

  it("un smartphone sans couleur au Catalogue se parcourt par variantes", () => {
    expect(by("phone", [])).toBe(true);
  });
});

describe("deckOf", () => {
  it("garde les variantes en stock de l'état, de la moins chère à la plus chère", () => {
    expect(deckOf(stock, "refurbished").map((one) => one.reference)).toEqual(["o-pas-cher", "o-cher"]);
  });
});

describe("startDeck", () => {
  it("commence par le neuf, sur la première variante", () => {
    expect(startDeck(stock, {})).toEqual({ condition: "new", index: 0 });
  });

  it("commence par l'occasion quand il n'y a pas de neuf", () => {
    expect(startDeck(stock.slice(0, 3), {})).toEqual({ condition: "refurbished", index: 0 });
  });

  it("ouvre la variante du lien d'une story, même sans l'état dans l'adresse", () => {
    expect(startDeck(stock, { variante: "o-cher" })).toEqual({ condition: "refurbished", index: 1 });
  });

  it("ouvre la première variante de la couleur demandée, dans l'état demandé", () => {
    expect(startDeck(stock, { etat: "occasion", couleur: "Gris" })).toEqual({ condition: "refurbished", index: 1 });
    expect(startDeck(stock, { etat: "occasion", preview: "Gris" })).toEqual({ condition: "refurbished", index: 1 });
  });

  it("sans rien de demandé, ouvre la moins chère qui rentre dans le budget", () => {
    expect(startDeck(stock, { etat: "occasion" }, { min: 200, max: null })).toEqual({ condition: "refurbished", index: 1 });
    expect(startDeck(stock, { variante: "o-pas-cher" }, { min: 200, max: null })).toEqual({ condition: "refurbished", index: 0 });
    // Rien dans le budget : la moins chère. Et un PC sans couleur n'est pas pris pour « la couleur demandée ».
    expect(startDeck(stock, { etat: "occasion" }, { min: 900, max: null })).toEqual({ condition: "refurbished", index: 0 });
    expect(startDeck([variant("a", { price: 100 }), variant("b", { price: 300 })], {}, { min: 200, max: null }).index).toBe(1);
  });

  it("ignore une variante vendue ou une couleur absente", () => {
    expect(startDeck(stock, { etat: "occasion", variante: "o-vendu", couleur: "Rose" })).toEqual({ condition: "refurbished", index: 0 });
  });
});

describe("textes", () => {
  it("numérote seulement quand il y a plusieurs variantes", () => {
    expect(variantTitle("refurbished", 1, 3)).toBe("Occasion 2 sur 3");
    expect(variantTitle("refurbished", 0, 1)).toBe("Occasion");
    expect(variantTitle("new", 0, 2)).toBe("Neuf scellé 1 sur 2");
  });

  it("résume les options sans la couleur, dans l'ordre de la boutique", () => {
    const one = variant("a", { options: { Stockage: "512 Go", Couleur: "Gris", Processeur: "Core i5", RAM: "16 Go" } });
    expect(variantLine(one, "laptop")).toBe("Processeur Core i5 · RAM 16 Go · Stockage 512 Go");
  });
});

describe("mainPhoto", () => {
  const colors = [{ name: "Gris", photoUrl: "gris.png" }];

  const images = [{ id: 1, url: "principale.png" }];

  it("montre la photo de la couleur dès qu'elle est au Catalogue", () => {
    expect(mainPhoto(laptop([], { images, colors }), stock[0])).toBe("gris.png");
  });

  it("à défaut, la photo principale du produit, puis le dessin d'un PC", () => {
    // Un PC noir : seul le gris a sa photo.
    expect(mainPhoto(laptop([], { images, colors }), stock[1])).toBe("principale.png");
    expect(mainPhoto(laptop([]), stock[0])).toBe("/products/laptop.svg");
  });
});

describe("variantSearch", () => {
  it("écrit l'état et la variante, et retire la couleur", () => {
    expect(variantSearch("couleur=Gris&apercu=Noir&utm=ig", "refurbished", "o-cher")).toBe("utm=ig&etat=occasion&variante=o-cher");
  });

  it("sans variante, ne garde que l'état", () => {
    expect(variantSearch("variante=x", "new", null)).toBe("etat=neuf");
  });
});
