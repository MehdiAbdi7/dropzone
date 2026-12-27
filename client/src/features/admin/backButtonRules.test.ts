import { describe, expect, it } from "vitest";
import { backTarget, parentFromTrail, parentPath } from "./backButtonRules";

// Le bouton retour du back-office (02/12) : il remonte d'une étape DANS la page, sans regarder le chemin parcouru.
describe("parentPath", () => {
  it("ne propose rien sur la première page d'une section", () => {
    for (const path of ["/admin", "/admin/catalogue", "/admin/produits", "/admin/statistiques", "/admin/reglages"]) {
      expect(parentPath(path)).toBeNull();
    }
  });

  it("remonte au catalogue depuis une page du catalogue", () => {
    expect(parentPath("/admin/catalogue/3")).toBe("/admin/catalogue");
    expect(parentPath("/admin/catalogue/series/12")).toBe("/admin/catalogue");
  });

  it("remonte aux produits depuis une fiche ou un nouveau produit", () => {
    expect(parentPath("/admin/produits/42")).toBe("/admin/produits");
    expect(parentPath("/admin/produits/nouveau")).toBe("/admin/produits");
  });

  it("remonte à la liste depuis une facture ou une ancienne page de commande", () => {
    expect(parentPath("/admin/facture/7")).toBe("/admin/statistiques");
    expect(parentPath("/admin/commandes/7")).toBe("/admin/livraisons");
  });

  it("ignore une barre oblique finale", () => {
    expect(parentPath("/admin/catalogue/")).toBeNull();
  });
});

describe("parentFromTrail", () => {
  it("prend le dernier lien avant la page en cours", () => {
    const trail = [{ label: "Rangement", href: "/admin/catalogue" }, { label: "Smartphones", href: "/admin/catalogue/1" }, { label: "Apple" }];
    expect(parentFromTrail(trail)).toBe("/admin/catalogue/1");
  });

  it("ne prend jamais la page en cours, même si elle porte un lien", () => {
    expect(parentFromTrail([{ label: "Rangement", href: "/admin/catalogue" }, { label: "Ici", href: "/admin/catalogue/1" }])).toBe("/admin/catalogue");
  });

  it("ne propose rien quand le chemin n'a aucun lien", () => {
    expect(parentFromTrail([{ label: "Smartphones" }, { label: "iPhone" }])).toBeNull();
  });
});

describe("backTarget", () => {
  const stay = () => {};

  it("préfère l'étape annoncée par la page", () => {
    expect(backTarget("/admin/catalogue/series/12", "/admin/catalogue/marques/2", "admin")).toBe("/admin/catalogue/marques/2");
  });

  it("garde une étape interne à la page", () => {
    expect(backTarget("/admin/produits/nouveau", stay, "admin")).toBe(stay);
  });

  it("retombe sur la règle d'adresse quand la page n'annonce rien", () => {
    expect(backTarget("/admin/catalogue/3", null, "admin")).toBe("/admin/catalogue");
    expect(backTarget("/admin/catalogue", null, "admin")).toBeNull();
  });

  it("ne propose pas une page interdite au rôle", () => {
    expect(backTarget("/admin/facture/7", null, "store_manager")).toBeNull();
  });
});
