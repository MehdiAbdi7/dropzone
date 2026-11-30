import { describe, expect, it } from "vitest";
import { backAction, showsBackButton } from "./backButtonRules";

// Le bouton retour du back-office (30/11).
describe("showsBackButton", () => {
  it("se cache sur la première page du rôle", () => {
    expect(showsBackButton("/admin", "/admin")).toBe(false);
    expect(showsBackButton("/admin/vente", "/admin/vente")).toBe(false);
  });

  it("s'affiche sur toutes les autres pages, même en dessous de la première", () => {
    expect(showsBackButton("/admin/commandes", "/admin")).toBe(true);
    expect(showsBackButton("/admin/commandes/12", "/admin")).toBe(true);
    expect(showsBackButton("/admin/vente/historique", "/admin/vente")).toBe(true);
  });

  it("ignore une barre oblique finale", () => {
    expect(showsBackButton("/admin/", "/admin")).toBe(false);
  });
});

describe("backAction", () => {
  it("revient à la page précédente quand la personne a déjà navigué dans le back-office", () => {
    expect(backAction(true)).toBe("history");
  });

  it("ramène à la première page quand la page a été ouverte directement", () => {
    expect(backAction(false)).toBe("home");
  });
});
