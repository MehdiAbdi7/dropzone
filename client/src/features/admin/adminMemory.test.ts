import { describe, expect, it } from "vitest";
import { parseAdminPages, safeAdminHref } from "./adminMemory";

describe("safeAdminHref", () => {
  it("rend l'adresse d'une page de la section demandée, filtres compris", () => {
    expect(safeAdminHref("commandes", "/admin/commandes?type=pickup")).toBe("/admin/commandes?type=pickup");
    expect(safeAdminHref("commandes", "/admin/commandes")).toBe("/admin/commandes");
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
