import { describe, expect, it } from "vitest";
import { selectionTrail, productTrail } from "./productTrail";

// Le chemin d'un produit sous le titre de sa fiche (24/11, demande de Mehdi : la catégorie et le modèle se choisissent
// avant la fiche, ils s'y lisent comme un chemin cliquable, ils n'y sont plus une tuile).
const iphone18Pro = {
  category: { id: 1, name: "Smartphones", slug: "smartphones", kind: "phone" as const },
  brand: { id: 4, name: "iPhone" },
  maker: null,
  deviceModel: { id: 38, brand: "Apple", name: "iPhone 18 Pro", series: { id: 11, name: "iPhone 18" } },
};

describe("productTrail", () => {
  it("un appareil : Vitrine, catégorie, marque, série, puis le modèle, sans lien (c'est la page)", () => {
    expect(productTrail(iphone18Pro)).toEqual([
      { label: "Vitrine", href: "/admin/vitrine" },
      { label: "Smartphones", href: "/admin/vitrine?categorie=smartphones" },
      { label: "iPhone", href: "/admin/vitrine?categorie=smartphones&marque=4" },
      { label: "iPhone 18", href: "/admin/vitrine?categorie=smartphones&marque=4&serie=11" },
      { label: "iPhone 18 Pro" },
    ]);
  });

  it("aucun lien ne mène hors de la Vitrine", () => {
    for (const crumb of productTrail(iphone18Pro)) if (crumb.href) expect(crumb.href.startsWith("/admin/vitrine")).toBe(true);
  });

  it("un modèle sans série saute la série", () => {
    expect(productTrail({ ...iphone18Pro, deviceModel: { ...iphone18Pro.deviceModel, series: { id: 12, name: "iPhone 18 Pro" } } }).map((crumb) => crumb.label)).toEqual([
      "Vitrine",
      "Smartphones",
      "iPhone",
      "iPhone 18 Pro",
    ]);
    expect(productTrail({ ...iphone18Pro, deviceModel: { ...iphone18Pro.deviceModel, series: null } }).map((crumb) => crumb.label)).toEqual([
      "Vitrine",
      "Smartphones",
      "iPhone",
      "iPhone 18 Pro",
    ]);
  });

  it("un appareil sans marque garde l'essentiel", () => {
    expect(productTrail({ ...iphone18Pro, brand: null }).map((crumb) => crumb.label)).toEqual([
      "Vitrine",
      "Smartphones",
      "iPhone 18",
      "iPhone 18 Pro",
    ]);
  });

  it("un accessoire : Vitrine, catégorie, type, puis sa marque", () => {
    const charger = {
      category: { id: 2, name: "Accessoires", slug: "accessoires", kind: "accessory" as const },
      brand: { id: 9, name: "Chargeurs" },
      maker: { id: 3, name: "Anker" },
      deviceModel: null,
    };
    expect(productTrail(charger)).toEqual([
      { label: "Vitrine", href: "/admin/vitrine" },
      { label: "Accessoires", href: "/admin/vitrine?categorie=accessoires" },
      { label: "Chargeurs", href: "/admin/vitrine?categorie=accessoires&marque=9" },
      { label: "Anker", href: "/admin/vitrine?categorie=accessoires&marque=9&fabricant=3" },
    ]);
  });

  it("un accessoire sans marque finit sur son type", () => {
    const labels = productTrail({
      category: { id: 2, name: "Accessoires", kind: "accessory" },
      brand: { id: 9, name: "Chargeurs" },
      maker: null,
      deviceModel: null,
    }).map((crumb) => crumb.label);
    expect(labels).toEqual(["Vitrine", "Accessoires", "Chargeurs"]);
  });
});

describe("selectionTrail", () => {
  it("à la création, le choix en cours : des noms sans lien, les morceaux choisis seulement", () => {
    expect(selectionTrail({ category: "Smartphones", brand: "iPhone", last: "iPhone 18 Pro" })).toEqual([
      { label: "Stock", href: "/admin/produits" },
      { label: "Smartphones" },
      { label: "iPhone" },
      { label: "iPhone 18 Pro" },
    ]);
    expect(selectionTrail({ category: "Smartphones", brand: null, last: null }).map((crumb) => crumb.label)).toEqual(["Stock", "Smartphones"]);
  });
});
