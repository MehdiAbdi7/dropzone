import { describe, expect, it } from "vitest";
import { ficheHref, vitrineHref } from "./vitrineHref";

describe("vitrineHref", () => {
  it("écrit l'étape dans l'adresse de la Vitrine", () => {
    expect(vitrineHref({})).toBe("/admin/vitrine");
    expect(vitrineHref({ category: "smartphones", brand: 1, series: 6 })).toBe("/admin/vitrine?categorie=smartphones&marque=1&serie=6");
  });

  it("la fiche garde l'étape pour le retour", () => {
    expect(ficheHref(6, "/admin/vitrine?categorie=smartphones")).toBe("/admin/produits/6?retour=%2Fadmin%2Fvitrine%3Fcategorie%3Dsmartphones");
  });
});
