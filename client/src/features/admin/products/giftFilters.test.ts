import { describe, expect, it } from "vitest";
import type { GiftOption } from "@/features/admin/api/productsApi";
import { giftMakers, giftSections, giftTypes, NO_GIFT_FILTER, visibleGifts } from "./giftFilters";

const spigen = { name: "Spigen", slug: "spigen", logoUrl: null };
const ringke = { name: "Ringke", slug: "ringke", logoUrl: null };
const coques = { name: "Coques", slug: "coques" };
const verres = { name: "Verres incassables", slug: "verres" };

function gift(id: number, over: Partial<GiftOption>): GiftOption {
  return {
    id,
    reference: `reference-${id}`,
    label: "",
    price: 1000,
    stock: 3,
    productId: id,
    productName: "Produit",
    details: "",
    image: null,
    type: coques,
    maker: null,
    ...over,
  };
}

// Dans l'ordre de l'API : les types, puis les marques, puis le nom.
const options: GiftOption[] = [
  gift(1, { productId: 10, productName: "Coque Ultra Hybrid", details: "iPhone 15", type: coques, maker: spigen }),
  gift(2, { productId: 10, productName: "Coque Ultra Hybrid", details: "iPhone 16", type: coques, maker: spigen }),
  gift(3, { productId: 11, productName: "Coque Fusion", details: "iPhone 15", type: coques, maker: ringke }),
  gift(4, { productId: 12, productName: "Verre Écran", details: "iPhone 15", type: verres, maker: null }),
  gift(5, { productId: 13, productName: "Câble sans type", type: null }),
];

describe("giftTypes", () => {
  it("donne les types dans l'ordre de l'API, avec le nombre d'accessoires (pas de variantes), « Autres » pour un accessoire sans type", () => {
    expect(giftTypes(options).map((type) => [type.slug, type.count])).toEqual([
      ["coques", 2],
      ["verres", 1],
      ["autres", 1],
    ]);
  });
});

describe("giftMakers", () => {
  it("donne les marques du type choisi, avec le nombre d'accessoires", () => {
    expect(giftMakers(options, "coques").map((maker) => [maker.slug, maker.count])).toEqual([
      ["spigen", 1],
      ["ringke", 1],
    ]);
  });

  it("n'en donne aucune sans type, ni pour un type sans marque", () => {
    expect(giftMakers(options, null)).toEqual([]);
    expect(giftMakers(options, "verres")).toEqual([]);
  });
});

describe("visibleGifts", () => {
  it("sans filtre : tout", () => {
    expect(visibleGifts(options, NO_GIFT_FILTER)).toHaveLength(5);
  });

  it("filtre par type puis par marque", () => {
    expect(visibleGifts(options, { ...NO_GIFT_FILTER, type: "coques" }).map((one) => one.id)).toEqual([1, 2, 3]);
    expect(visibleGifts(options, { type: "coques", maker: "spigen", query: "" }).map((one) => one.id)).toEqual([1, 2]);
    expect(visibleGifts(options, { ...NO_GIFT_FILTER, type: "autres" }).map((one) => one.id)).toEqual([5]);
  });

  it("cherche dans le nom, les options et la marque, sans accents ni majuscules", () => {
    expect(visibleGifts(options, { ...NO_GIFT_FILTER, query: "ecran" }).map((one) => one.id)).toEqual([4]);
    expect(visibleGifts(options, { ...NO_GIFT_FILTER, query: "ringke" }).map((one) => one.id)).toEqual([3]);
    expect(visibleGifts(options, { ...NO_GIFT_FILTER, query: "coque 16" }).map((one) => one.id)).toEqual([2]);
  });
});

describe("giftSections", () => {
  it("range par type puis par accessoire, chacun avec ses variantes", () => {
    const sections = giftSections(options);
    expect(sections.map((section) => section.type.slug)).toEqual(["coques", "verres", "autres"]);
    expect(sections[0].products.map((product) => [product.name, product.variants.length])).toEqual([
      ["Coque Ultra Hybrid", 2],
      ["Coque Fusion", 1],
    ]);
  });
});
