import { describe, expect, it } from "vitest";
import type { ProductDetail } from "@/types/api";
import { journeyBackHref, productJourney } from "./journey";

// Un Huawei P30 Pro : catégorie smartphones, marque Huawei, série Huawei P30, avec des couleurs.
const product = (over: Partial<ProductDetail> = {}): ProductDetail =>
  ({
    name: "P30 Pro",
    slug: "p30-pro",
    category: { name: "Smartphones", slug: "smartphones", kind: "phone" },
    brand: { name: "Huawei", slug: "huawei" },
    series: { name: "Huawei P30", slug: "huawei-p30" },
    colors: [{ name: "Noir", photoUrl: null }],
    ...over,
  }) as ProductDetail;

describe("productJourney", () => {
  it("dit chaque choix du client, et la page où le changer", () => {
    expect(productJourney(product(), "new", "Noir").map(({ label, value, href }) => [label, value, href])).toEqual([
      ["Catégorie", "Smartphones", "/boutique"],
      ["Marque et série", "Huawei P30", "/boutique/smartphones/huawei"],
      ["Modèle", "P30 Pro", "/boutique/smartphones/huawei?serie=huawei-p30"],
      ["État", "Neuf scellé", "/boutique/smartphones?modele=p30-pro"],
      ["Couleur et offres", "Noir", null],
    ]);
  });

  it("ne mène jamais à une ancienne page", () => {
    const hrefs = productJourney(product(), "refurbished", null).map(({ href }) => href ?? "");
    expect(hrefs.filter((href) => href.startsWith("/produits") || /^\/boutique\/[^/]+\/[^/]+\/[^/]+/.test(href))).toEqual([]);
  });

  it("sans série, l'étape est la marque ; sans marque, « Autres »", () => {
    expect(productJourney(product({ series: null }), "new", null)[1]).toEqual({ key: "brand", label: "Marque", value: "Huawei", href: "/boutique/smartphones", brand: "Huawei" });
    expect(productJourney(product({ series: null, brand: null }), "new", null)[1].value).toBe("Autres");
  });

  it("finit par « Votre appareil » pour un PC, une tablette, ou un appareil sans couleur", () => {
    const last = (over: Partial<ProductDetail>) => productJourney(product(over), "new", null).at(-1)?.label;
    expect(last({ category: { name: "Tablettes", slug: "tablettes", kind: "tablet" } as ProductDetail["category"] })).toBe("Votre appareil");
    expect(last({ colors: [] })).toBe("Votre appareil");
  });
});

describe("journeyBackHref", () => {
  it("ramène à la page de la catégorie, sur ce modèle", () => {
    expect(journeyBackHref(productJourney(product(), "new", "Noir"))).toBe("/boutique/smartphones?modele=p30-pro");
  });
});
