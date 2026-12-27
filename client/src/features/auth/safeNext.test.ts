import { describe, expect, it } from "vitest";
import { homeFor } from "@/features/admin/access";
import { safeNext } from "./safeNext";

const ORIGIN = "https://dropzone-eight.vercel.app";

describe("safeNext", () => {
  it("garde une page de la boutique", () => {
    expect(safeNext("/compte/commandes", "/compte", ORIGIN)).toBe("/compte/commandes");
  });

  it("garde les paramètres et l'ancre", () => {
    expect(safeNext("/admin/produits?statut=brouillon#liste", "/admin", ORIGIN)).toBe(
      "/admin/produits?statut=brouillon#liste",
    );
  });

  it("sans page demandée, envoie le client sur /compte et l'admin sur /admin", () => {
    expect(safeNext(undefined, "/compte", ORIGIN)).toBe("/compte");
    expect(safeNext(undefined, "/admin", ORIGIN)).toBe("/admin");
  });

  // Le repli est donné par l'appelant : le Gérant et les Commandes arrivent sur le tableau de bord (16/12).
  it("sans page demandée, envoie le Gérant et les Commandes sur /admin, le client sur /compte", () => {
    for (const role of ["order_manager", "admin"] as const) {
      expect(safeNext(undefined, homeFor(role), ORIGIN), role).toBe("/admin");
    }
    expect(safeNext(undefined, homeFor("customer"), ORIGIN)).toBe("/compte");
  });

  it("une adresse refusée ramène aussi sur la première page du rôle, jamais sur un autre site", () => {
    expect(safeNext("https://pirate.example", homeFor("order_manager"), ORIGIN)).toBe("/admin");
  });

  // Une « redirection ouverte » : un lien de connexion piégé qui, une fois connecté,
  // emmène sur un autre site. Chaque adresse ci-dessous mène hors de la boutique.
  it.each([
    ["une adresse complète", "https://pirate.example"],
    ["une adresse sans protocole", "//pirate.example"],
    ["une barre oblique inverse, lue comme / par le navigateur", "/\\pirate.example"],
    ["une tabulation, retirée par le navigateur", "/\t/pirate.example"],
    ["un script", "javascript:alert(1)"],
    // new URL nettoie le chemin : ces trois-là deviennent « //pirate.example ».
    ["un point qui disparaît au nettoyage", "/.//pirate.example"],
    ["un dossier parent qui disparaît au nettoyage", "/a/..//pirate.example"],
    ["un point encodé (%2e)", "/%2e//pirate.example"],
  ])("refuse %s", (_case, suite) => {
    expect(safeNext(suite, "/compte", ORIGIN)).toBe("/compte");
  });
});
