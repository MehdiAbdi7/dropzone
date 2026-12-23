import { formatPrice } from "@/lib/format";
import { describe, expect, it } from "vitest";
import type { ProductDetail, Variant } from "@/types/api";
import { deckLine, deckOf, hasViewer, mainPhoto, startDeck, unitLine, usesVariantViewer, variantLine, variantSearch, variantTitle } from "./variantViewerRules";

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
  it("les PC et les tablettes la parcourent par variantes", () => {
    expect(["laptop", "tablet", "phone", "watch", "accessory"].map((kind) => usesVariantViewer(kind as "phone"))).toEqual([true, true, false, false, false]);
  });

  it("un PC sans couleurs l'a aussi, un smartphone sans couleurs non", () => {
    expect(hasViewer(laptop([]))).toBe(true);
    expect(hasViewer(laptop([], { category: { name: "S", slug: "s", kind: "phone" } }))).toBe(false);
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

  it("montre la photo principale du produit", () => {
    expect(mainPhoto(laptop([], { images: [{ id: 1, url: "principale.png" }], colors }), stock[0])).toBe("principale.png");
  });

  it("à défaut, la photo de la couleur, puis le dessin d'un PC", () => {
    expect(mainPhoto(laptop([], { colors }), stock[0])).toBe("gris.png");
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

describe("deckLine", () => {
  const base = { Couleur: "Gris", RAM: "16 Go", Stockage: "512 Go", Processeur: "Core i5" };
  const a = variant("a", { price: 139000, options: { ...base, "Carte graphique": "UHD" } });
  const b = variant("b", { price: 149000, batteryHealth: 86, options: { ...base, "Carte graphique": "RTX 3050" } });

  it("garde la RAM, le stockage et ce qui change d'une variante à l'autre", () => {
    const line = deckLine(b, [a, b], "laptop");
    expect(line).toContain("RAM 16 Go");
    expect(line).toContain("512 Go");
    expect(line).toContain("RTX 3050");
    expect(line).not.toContain("Core i5");
    expect(line).not.toContain("Gris");
    expect(line.endsWith(`Batterie 86 % · ${formatPrice(149000)}`)).toBe(true);
  });

  it("mêmes options partout : la RAM, le stockage et le prix", () => {
    expect(deckLine(a, [a], "laptop").split(" · ")).toHaveLength(3);
  });
});

describe("unitLine", () => {
  it("résume ce qui change d'une occasion à l'autre", () => {
    const one = variant("a", { price: 142000, grade: 9, batteryHealth: 88, options: { Couleur: "Noir", Stockage: "256 Go" } });
    expect(unitLine(one)).toBe(`256 Go · 9/10 · Batterie 88 % · ${formatPrice(142000)}`);
  });

  it("n'invente rien quand une valeur manque", () => {
    expect(unitLine(variant("a", { price: 100 }))).toBe(formatPrice(100));
  });
});
