import { describe, expect, it } from "vitest";
import type { Variant } from "@/types/api";
import { carouselSlides, showcaseUnit, slidePhoto } from "./showcase";
import type { ProductDetail } from "@/types/api";

const unit = (sku: string, patch: Partial<Variant> = {}): Variant => ({
  sku,
  options: {},
  price: 100000,
  stock: 1,
  condition: "refurbished",
  grade: 9,
  batteryHealth: 90,
  replacedParts: [],
  compatibleParts: [],
  defects: [],
  limitations: [],
  withBox: false,
  details: null,
  gifts: [],
  ...patch,
});

const gift = { sku: "CHG", name: "Chargeur", options: {}, price: 2500, quantity: 1, image: null, available: true };

describe("showcaseUnit : l'occasion montrée en vitrine sur l'accueil", () => {
  it("préfère une fiche complète (note, batterie, boîte) avec un article offert et sans limitation", () => {
    const variants = [
      unit("IMPORTEE", { grade: null, batteryHealth: null, withBox: null, gifts: [gift] }),
      unit("LIMITEE", { gifts: [gift], limitations: ["Face ID ne fonctionne pas"] }),
      unit("COMPLETE"),
      unit("COMPLETE-CADEAU", { gifts: [gift] }),
    ];
    expect(showcaseUnit(variants)?.sku).toBe("COMPLETE-CADEAU");
  });

  it("passe une fiche complète devant un article offert sur une fiche incomplète", () => {
    const variants = [unit("IMPORTEE", { grade: null, gifts: [gift] }), unit("COMPLETE")];
    expect(showcaseUnit(variants)?.sku).toBe("COMPLETE");
  });

  it("se contente d'une fiche incomplète s'il n'y a rien d'autre, sans limitation d'abord", () => {
    const variants = [unit("LIMITEE", { grade: null, limitations: ["Wi-Fi seulement"] }), unit("IMPORTEE", { grade: null })];
    expect(showcaseUnit(variants)?.sku).toBe("IMPORTEE");
  });

  it("ignore les neufs scellés et ne renvoie rien sans occasion", () => {
    expect(showcaseUnit([unit("NEUF", { condition: "new" })])).toBeNull();
  });
});

// Le carrousel d'occasions de l'accueil (30/11).
const product = (slug: string, variants: Variant[], patch: Partial<ProductDetail> = {}): ProductDetail =>
  ({ id: 1, name: slug, slug, images: [], colors: [], variants, ...patch }) as unknown as ProductDetail;

describe("carouselSlides", () => {
  it("prend le meilleur exemplaire de chaque appareil, dans l'ordre", () => {
    const slides = carouselSlides([
      product("a", [unit("A-IMPORTEE", { grade: null, batteryHealth: null, withBox: null }), unit("A-COMPLETE")]),
      product("b", [unit("B1")]),
    ]);
    expect(slides.map((slide) => slide.unit.sku)).toEqual(["A-COMPLETE", "B1"]);
  });

  it("saute un produit sans occasion en stock", () => {
    const slides = carouselSlides([
      product("neuf", [unit("N", { condition: "new" })]),
      product("epuise", [unit("E", { stock: 0 })]),
      product("ok", [unit("OK")]),
    ]);
    expect(slides.map((slide) => slide.product.slug)).toEqual(["ok"]);
  });

  it("s'arrête au nombre demandé", () => {
    const many = Array.from({ length: 9 }, (_, index) => product(`p${index}`, [unit(`U${index}`)]));
    expect(carouselSlides(many, 4)).toHaveLength(4);
    expect(carouselSlides(many)).toHaveLength(6);
  });

  it("n'a rien à montrer sans occasion", () => {
    expect(carouselSlides([])).toEqual([]);
  });
});

describe("slidePhoto", () => {
  const colors = [{ name: "Noir", photoUrl: "https://img/noir.webp" }, { name: "Bleu", photoUrl: null }];
  const images = [{ id: 1, url: "https://img/produit.webp" }];

  it("préfère la photo de l'exemplaire, puis celle de sa couleur, puis celle du produit", () => {
    const withMedia = { options: { Couleur: "Noir" }, media: [{ kind: "video" as const, url: "v", posterUrl: null }, { kind: "photo" as const, url: "https://img/exemplaire.webp", posterUrl: null }] };
    expect(slidePhoto({ images, colors }, withMedia)).toBe("https://img/exemplaire.webp");
    expect(slidePhoto({ images, colors }, { options: { Couleur: "Noir" } })).toBe("https://img/noir.webp");
    expect(slidePhoto({ images, colors }, { options: { Couleur: "Bleu" } })).toBe("https://img/produit.webp");
    expect(slidePhoto({ images, colors }, { options: {} })).toBe("https://img/produit.webp");
  });

  it("rend null quand rien n'a de photo", () => {
    expect(slidePhoto({ images: [], colors: [] }, { options: {} })).toBeNull();
  });
});
