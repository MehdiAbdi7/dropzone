import { describe, expect, it } from "vitest";
import { parseAdminPages, safeAdminHref } from "./adminMemory";

describe("safeAdminHref", () => {
  it("rend l'adresse d'une page de la section demandée, filtres compris", () => {
    expect(safeAdminHref("commandes", "/admin/commandes?type=pickup")).toBe("/admin/commandes?type=pickup");
    expect(safeAdminHref("commandes", "/admin/livraisons?status=pending")).toBe("/admin/livraisons?status=pending");
  });

  it("refuse une page d'une autre section et tout ce qui n'est pas du back-office", () => {
    expect(safeAdminHref("commandes", "/admin/historique")).toBeNull();
    expect(safeAdminHref("commandes", "/boutique")).toBeNull();
    expect(safeAdminHref("commandes", "//autre-site.com/admin/commandes")).toBeNull();
    expect(safeAdminHref("commandes", "https://autre-site.com/admin/commandes")).toBeNull();
    expect(safeAdminHref("commandes", "/admin/commandes x")).toBeNull();
    expect(safeAdminHref("commandes", 42)).toBeNull();
    expect(safeAdminHref("commandes", null)).toBeNull();
  });
});

describe("parseAdminPages", () => {
  it("garde les pages valides et jette le reste", () => {
    const raw = JSON.stringify({
      commandes: "/admin/commandes?type=pickup",
      historique: "/admin/commandes",
      catalogue: "javascript:alert(1)",
    });
    expect(parseAdminPages(raw)).toEqual({ commandes: "/admin/commandes?type=pickup" });
  });

  it("donne une mémoire vide pour un contenu absent ou abîmé", () => {
    expect(parseAdminPages(null)).toEqual({});
    expect(parseAdminPages("pas du json")).toEqual({});
    expect(parseAdminPages("[1,2]")).toEqual({});
    expect(parseAdminPages('"texte"')).toEqual({});
  });
});

// Une adresse qui redirige ailleurs ne doit jamais être retenue (10/12) : après avoir ouvert une vente au magasin par son
// lien, « Commandes » renvoyait sans fin dans l'Historique, fenêtre de la vente ouverte.
describe("safeAdminHref, pages de passage", () => {
  it("ne garde ni la fiche d'une commande ni l'ancienne liste, qui redirigent", () => {
    expect(safeAdminHref("commandes", "/admin/commandes/42")).toBeNull();
    expect(safeAdminHref("commandes", "/admin/commandes?type=in_store")).toBeNull();
    expect(safeAdminHref("commandes", "/admin/commandes")).toBeNull();
  });

  it("garde les réservations et les livraisons", () => {
    expect(safeAdminHref("commandes", "/admin/commandes?type=pickup&commande=3")).toBe("/admin/commandes?type=pickup&commande=3");
    expect(safeAdminHref("commandes", "/admin/livraisons")).toBe("/admin/livraisons");
  });
});
