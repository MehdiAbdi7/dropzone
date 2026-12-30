import { describe, expect, it } from "vitest";
import type { Variant } from "@/types/api";
import { carouselSlides, showcaseUnit, slideFacts, slidePhoto } from "./showcase";
import type { ProductDetail } from "@/types/api";

const unit = (reference: string, patch: Partial<Variant> = {}): Variant => ({
  reference,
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

const gift = { reference: "CHG", name: "Chargeur", options: {}, price: 2500, quantity: 1, image: null, available: true };

describe("showcaseUnit : l'occasion montrée en vitrine sur l'accueil", () => {
  it("préfère une fiche complète (note, batterie, boîte) avec un article offert et sans limitation", () => {
    const variants = [
      unit("IMPORTEE", { grade: null, batteryHealth: null, withBox: null, gifts: [gift] }),
      unit("LIMITEE", { gifts: [gift], limitations: ["Face ID ne fonctionne pas"] }),
      unit("COMPLETE"),
      unit("COMPLETE-CADEAU", { gifts: [gift] }),
    ];
    expect(showcaseUnit(variants)?.reference).toBe("COMPLETE-CADEAU");
  });

  it("passe une fiche complète devant un article offert sur une fiche incomplète", () => {
    const variants = [unit("IMPORTEE", { grade: null, gifts: [gift] }), unit("COMPLETE")];
    expect(showcaseUnit(variants)?.reference).toBe("COMPLETE");
  });

  it("se contente d'une fiche incomplète s'il n'y a rien d'autre, sans limitation d'abord", () => {
    const variants = [unit("LIMITEE", { grade: null, limitations: ["Wi-Fi seulement"] }), unit("IMPORTEE", { grade: null })];
    expect(showcaseUnit(variants)?.reference).toBe("IMPORTEE");
  });

  it("ignore les neufs scellés et ne renvoie rien sans occasion", () => {
    expect(showcaseUnit([unit("NEUF", { condition: "new" })])).toBeNull();
  });
});

// Le carrousel d'occasions de l'accueil (30/11).
const product = (slug: string, variants: Variant[], patch: Partial<ProductDetail> = {}): ProductDetail =>
  ({ id: 1, name: slug, slug, images: [], colors: [], variants, ...patch }) as unknown as ProductDetail;

describe("carouselSlides", () => {
  it("suit l'ordre des arrivages : la dernière occasion ajoutée d'abord", () => {
    const details = { a: product("a", [unit("A1")]), b: product("b", [unit("B1")]) };
    const slides = carouselSlides([{ slug: "b", arrivalReference: "B1" }, { slug: "a", arrivalReference: "A1" }], details);
    expect(slides.map((slide) => slide.unit.reference)).toEqual(["B1", "A1"]);
  });

  it("garde une seule occasion par modèle, la dernière ajoutée encore en stock", () => {
    const details = { a: product("a", [unit("A1"), unit("A2"), unit("A3", { stock: 0 })]), b: product("b", [unit("B1")]) };
    const arrivals = ["A3", "A2", "A1", "B1"].map((arrivalReference) => ({ slug: arrivalReference[0].toLowerCase(), arrivalReference }));
    expect(carouselSlides(arrivals, details).map((slide) => slide.unit.reference)).toEqual(["A2", "B1"]);
  });

  it("saute une occasion épuisée, un neuf, ou dont la fiche manque", () => {
    const details = {
      a: product("a", [unit("A1", { stock: 0 })]),
      b: product("b", [unit("B1", { condition: "new" })]),
      c: product("c", [unit("C1")]),
      d: null,
    };
    const slides = carouselSlides(
      [{ slug: "a", arrivalReference: "A1" }, { slug: "b", arrivalReference: "B1" }, { slug: "d", arrivalReference: "D1" }, { slug: "c", arrivalReference: "C1" }],
      details,
    );
    expect(slides.map((slide) => slide.unit.reference)).toEqual(["C1"]);
  });

  it("ne montre jamais deux fois le même exemplaire", () => {
    const details = { a: product("a", [unit("A1")]) };
    expect(carouselSlides([{ slug: "a", arrivalReference: "A1" }, { slug: "a", arrivalReference: "A1" }], details)).toHaveLength(1);
  });

  it("s'arrête au nombre demandé", () => {
    const details = Object.fromEntries(Array.from({ length: 9 }, (_, index) => [`p${index}`, product(`p${index}`, [unit(`U${index}`)])]));
    const arrivals = Array.from({ length: 9 }, (_, index) => ({ slug: `p${index}`, arrivalReference: `U${index}` }));
    expect(carouselSlides(arrivals, details, 4)).toHaveLength(4);
    expect(carouselSlides(arrivals, details)).toHaveLength(6);
  });

  it("n'a rien à montrer sans occasion", () => {
    expect(carouselSlides([], {})).toEqual([]);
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

// Les lignes de la carte compacte du téléphone (30/11).
describe("slideFacts", () => {
  it("dit qu'il n'y a rien à signaler", () => {
    expect(slideFacts({ replacedParts: [], compatibleParts: [], defects: [], limitations: [] })).toEqual([
      { tone: "clean", text: "Aucune pièce changée, aucun défaut" },
    ]);
  });

  it("nomme chaque pièce changée avec son origine", () => {
    const facts = slideFacts({ replacedParts: ["Batterie", "Écran"], compatibleParts: ["Écran"], defects: [], limitations: [] });
    expect(facts).toEqual([
      { tone: "part", text: "Batterie : pièce changée, d'origine" },
      { tone: "part", text: "Écran : pièce changée, compatible" },
    ]);
  });

  it("nomme chaque défaut tel quel", () => {
    const facts = slideFacts({ replacedParts: [], compatibleParts: [], defects: ["Rayures légères sur l'écran", "Éclat sur le bouton"], limitations: [] });
    expect(facts).toEqual([
      { tone: "defect", text: "Rayures légères sur l'écran" },
      { tone: "defect", text: "Éclat sur le bouton" },
    ]);
  });

  it("ajoute les limitations après les pièces et les défauts", () => {
    const facts = slideFacts({ replacedParts: ["Batterie"], compatibleParts: [], defects: ["Rayure"], limitations: ["Face ID ne marche pas"] });
    expect(facts.map((fact) => fact.tone)).toEqual(["part", "defect", "limitation"]);
    expect(facts[2].text).toBe("Face ID ne marche pas");
  });
});
