import { describe, expect, it } from "vitest";
import { canAccess } from "./access";
import { BOTTOM_MORE, BOTTOM_PRIMARY, MENU_SECTIONS, NAV_SECTIONS, SECTIONS, activeTab, bottomBarFor, ordersHref, ordersListHref, sectionFor, visibleSections, visibleTabs, navGroups } from "./navConfig";

const params = (query = "") => new URLSearchParams(query);

// La barre du bas du téléphone (04/12) : remplie pour tous, avec le geste principal du rôle au milieu, en relief.
describe("bottomBarFor", () => {
  const keys = (role: Parameters<typeof bottomBarFor>[0]) => bottomBarFor(role).items.map((item) => item.key);

  it.each([
    ["seller", ["accueil", "commandes", "vente", "catalogue"], "vente", ["atelier", "clients"]],
    ["order_manager", ["accueil", "vente", "commandes", "catalogue"], "commandes", ["atelier", "clients"]],
    ["store_manager", ["magasin", "vente", "atelier", "catalogue"], "vente", ["clients"]],
    ["technician", [], "", []],
    ["admin", ["accueil", "vente", "commandes", "catalogue"], "commandes", ["atelier", "statistiques", "clients"]],
  ] as const)("%s", (role, items, featured, more) => {
    expect(keys(role)).toEqual(items);
    expect(bottomBarFor(role).featured).toBe(featured);
    expect(bottomBarFor(role).more.map((section) => section.key)).toEqual(more);
  });

  it("l'entrée en relief est au milieu de la barre, « Plus » compris", () => {
    for (const role of ["seller", "order_manager", "admin"] as const) {
      const bar = bottomBarFor(role);
      expect(bar.items.findIndex((item) => item.key === bar.featured), role).toBe(Math.floor((bar.items.length + 1) / 2));
    }
  });

  it("chaque entrée de la barre est une page permise au rôle", () => {
    for (const role of ["seller", "order_manager", "store_manager", "admin"] as const) {
      for (const item of bottomBarFor(role).items) expect(canAccess(role, item.href), `${role} ${item.key}`).toBe(true);
    }
  });
});

// Chaque rôle voit les sections qu'il peut ouvrir (la règle vient de access.ts).
describe("visibleSections", () => {
  const keys = (role: Parameters<typeof visibleSections>[0]) => visibleSections(role).map((section) => section.key);

  it.each(["seller", "order_manager"] as const)("le %s : tout sauf l'Historique et le menu de l'admin", (role) => {
    expect(keys(role)).toEqual(["accueil", "vente", "commandes", "catalogue", "atelier", "clients"]);
  });

  it("le Magasin : le comptoir, ses ventes du jour, le catalogue et l'atelier", () => {
    expect(keys("store_manager")).toEqual(["vente", "catalogue", "magasin", "atelier", "clients"]);
  });

  it("le technicien n'a qu'une page : l'atelier, avec Réparations, Pièces et Reprises", () => {
    expect(navGroups("technician").flatMap((group) => group.sections.map((section) => section.key))).toEqual(["atelier"]);
    const section = sectionFor("/admin/reprises", "technician")!;
    expect(section.key).toBe("atelier");
    expect(visibleTabs(section, "technician").map((tab) => tab.label)).toEqual(["Réparations", "Pièces", "Reprises"]);
  });

  it("l'admin : toutes les sections, sauf les ventes du jour du Magasin", () => {
    expect(keys("admin")).toEqual(SECTIONS.map((section) => section.key).filter((key) => key !== "magasin"));
  });

  it("un client : aucune", () => {
    expect(keys("customer")).toEqual([]);
  });
});

describe("les sections du back-office", () => {
  it("onze sections : la caisse n'en est plus une (c'est une fenêtre de la barre du haut), l'atelier suit le catalogue, les comptes sont au menu ☰", () => {
    expect(SECTIONS.map((section) => section.key)).toEqual([
      "accueil",
      "vente",
      "commandes",
      "catalogue",
      "magasin",
      "atelier",
      "statistiques",
      "clients",
      "personnalisation",
      "comptes",
    ]);
  });

  it("une section à onglets s'ouvre sur son premier onglet, et aucune adresse n'apparaît deux fois ailleurs", () => {
    for (const section of SECTIONS) {
      if (section.tabs) expect(section.href, section.key).toBe(section.tabs[0]!.href);
    }
    const tabHrefs = SECTIONS.flatMap((section) => (section.tabs ?? []).map((tab) => tab.href));
    const sectionHrefs = SECTIONS.filter((section) => !section.tabs).map((section) => section.href);
    const all = [...tabHrefs, ...sectionHrefs];
    expect(new Set(all).size).toBe(all.length);
  });

  it("chaque page appartient à une section", () => {
    const cases: [string, string][] = [
      ["/admin", "accueil"],
      ["/admin/vente", "vente"],
      ["/admin/livraisons", "commandes"],
      ["/admin/commandes", "commandes"],
      ["/admin/commandes/12", "commandes"],
      ["/admin/catalogue", "catalogue"],
      ["/admin/catalogue/modeles/3/couleurs/noir", "catalogue"],
      ["/admin/produits", "catalogue"],
      ["/admin/produits/nouveau", "catalogue"],
      ["/admin/produits/7", "catalogue"],
      ["/admin/pieces", "atelier"],
      ["/admin/pieces/12", "atelier"],
      ["/admin/reparations", "atelier"],
      ["/admin/reparations/12", "atelier"],
      ["/admin/statistiques", "statistiques"],
      ["/admin/clients", "clients"],
      ["/admin/accueil", "personnalisation"],
      ["/admin/listes", "personnalisation"],
    ];
    for (const [path, key] of cases) expect(sectionFor(path)?.key, path).toBe(key);
  });

  it("Réglages n'est pas une section : il vit dans le menu du haut", () => {
    expect(sectionFor("/admin/reglages")).toBeUndefined();
  });

  it("« /admin » seul ne tire pas toutes les pages vers l'accueil", () => {
    expect(sectionFor("/admin/inconnue")).toBeUndefined();
  });

  it("la caisse n'est plus une section : c'est une fenêtre de la barre du haut", () => {
    expect(sectionFor("/admin/caisse")).toBeUndefined();
  });

  // Lot 5 : la vente et l'échange sont les deux gestes du comptoir, dans la même section.
  it("la vente et l'échange sont une seule page, le Comptoir, sans onglets", () => {
    expect(sectionFor("/admin/echange")?.key).toBe("vente");
    const section = sectionFor("/admin/vente")!;
    expect(section.label).toBe("Comptoir");
    expect(section.tabs).toBeUndefined();
  });

  // L'atelier (18/11, étape 2) : les réparations d'abord, les pièces ensuite, dans la même section.
  it("l'Atelier a deux onglets, Réparations et Pièces, et s'ouvre sur les réparations", () => {
    const section = sectionFor("/admin/pieces")!;
    expect(section.href).toBe("/admin/reparations");
    expect(section.tabs?.map((tab) => tab.label)).toEqual(["Réparations", "Pièces"]);
    expect(activeTab(section, "/admin/reparations", new URLSearchParams())?.label).toBe("Réparations");
    expect(activeTab(section, "/admin/pieces", new URLSearchParams())?.label).toBe("Pièces");
  });

  it("l'Atelier est vu par le technicien, le vendeur, le responsable et l'admin, jamais par un client", () => {
    const visible = (role: Parameters<typeof visibleSections>[0]) => visibleSections(role).map((section) => section.key);
    for (const role of ["admin", "technician", "seller", "order_manager"] as const) expect(visible(role), role).toContain("atelier");
    expect(visible("customer")).not.toContain("atelier");
  });

  // Renommée le 20/11 : « Atelier » ne disait pas ce qu'on y trouve. La clé interne `atelier` ne change pas.
  it("la section s'appelle « Pièces et réparations », et « Réparations » dans la barre du bas", () => {
    const section = SECTIONS.find((candidate) => candidate.key === "atelier");
    expect(section?.label).toBe("Pièces et réparations");
    expect(bottomBarFor("seller").more.map((item) => item.short ?? item.label)).toContain("Réparations");
  });

  it("les onglets de l'Atelier : tout le personnel voit Réparations et Pièces", () => {
    const section = sectionFor("/admin/reparations")!;
    for (const role of ["seller", "order_manager", "store_manager", "admin"] as const) {
      expect(visibleTabs(section, role).map((tab) => tab.label), role).toEqual(["Réparations", "Pièces"]);
    }
  });

  it("les reprises à mettre en vente sont un onglet du Catalogue", () => {
    expect(sectionFor("/admin/reprises")?.key).toBe("catalogue");
    expect(sectionFor("/admin/reprises")?.tabs?.map((tab) => tab.label)).toContain("Reprises");
  });
});

// Où chaque section s'affiche (demande de Mehdi du 14/11) : la Caisse et la Personnalisation sont dans le
// menu ☰ de la barre du haut (ordinateur comme téléphone), pas dans la barre latérale ni la barre du bas.
describe("où s'affiche chaque section", () => {
  const keys = (sections: { key: string }[]) => sections.map((section) => section.key);

  it("le menu ☰ prend la Personnalisation et les Comptes", () => {
    expect(keys(MENU_SECTIONS)).toEqual(["personnalisation", "comptes"]);
  });

  it("la barre latérale garde les autres, dans l'ordre de travail", () => {
    expect(keys(NAV_SECTIONS)).toEqual(["accueil", "vente", "commandes", "catalogue", "magasin", "atelier", "statistiques", "clients"]);
  });

  it("sur téléphone : Accueil, Ventes, Commandes au milieu, Catalogue, puis Plus avec le reste", () => {
    expect(keys(BOTTOM_PRIMARY)).toEqual(["accueil", "vente", "commandes", "catalogue", "magasin"]);
    expect(keys(BOTTOM_MORE)).toEqual(["atelier", "statistiques", "clients"]);
  });

  it("aucune section n'apparaît à deux endroits", () => {
    const all = [...keys(MENU_SECTIONS), ...keys(BOTTOM_PRIMARY), ...keys(BOTTOM_MORE)];
    expect(new Set(all).size).toBe(all.length);
    expect(all.sort()).toEqual(keys(SECTIONS).sort());
  });
});

describe("l'onglet actif d'une section", () => {
  const tabHref = (path: string, query = "") => {
    const section = sectionFor(path)!;
    return activeTab(section, path, params(query))?.href;
  };

  it("Commandes : seulement Livraisons et Retraits (une vente au magasin n'a pas d'étapes)", () => {
    expect(sectionFor("/admin/livraisons")?.tabs?.map((tab) => tab.label)).toEqual(["Livraisons", "Réservations"]);
    expect(tabHref("/admin/livraisons")).toBe("/admin/livraisons");
    expect(tabHref("/admin/commandes", "type=pickup")).toBe("/admin/commandes?type=pickup");
    expect(tabHref("/admin/commandes", "type=pickup&status=reserved")).toBe("/admin/commandes?type=pickup");
  });

  it("Stock et Vitrine : le Rangement et la création sous Stock, la fiche d'un produit sous Vitrine", () => {
    expect(tabHref("/admin/catalogue/modeles/3")).toBe("/admin/produits");
    expect(tabHref("/admin/produits")).toBe("/admin/produits");
    expect(tabHref("/admin/produits/nouveau")).toBe("/admin/produits");
    expect(tabHref("/admin/produits/12")).toBe("/admin/vitrine");
    expect(tabHref("/admin/vitrine")).toBe("/admin/vitrine");
  });

  it("Personnalisation : Boutique et Listes", () => {
    expect(tabHref("/admin/listes")).toBe("/admin/listes");
    expect(tabHref("/admin/accueil")).toBe("/admin/accueil");
  });

  it("le détail d'une commande n'allume aucun onglet", () => {
    expect(tabHref("/admin/commandes/12")).toBeUndefined();
  });
});

describe("ordersListHref : le retour du détail d'une commande", () => {
  it("une livraison et un retrait reviennent à leur liste, une vente au magasin à l'historique", () => {
    expect(ordersListHref("delivery")).toBe("/admin/livraisons");
    expect(ordersListHref("pickup")).toBe("/admin/commandes?type=pickup");
    expect(ordersListHref("in_store")).toBe("/admin/statistiques?voir=ventes&type=in_store");
    expect(ordersListHref("exchange")).toBe("/admin/statistiques?voir=ventes&type=exchange");
  });
});

describe("ordersHref : un état de commande mène au bon onglet", () => {
  it("les états d'une livraison vont sur la page Livraisons", () => {
    for (const status of ["pending", "confirmed", "shipped", "delivered", "collected", "returned", "cancelled"]) {
      expect(ordersHref(status), status).toBe(`/admin/livraisons?status=${status}`);
    }
  });

  it("les états d'un retrait vont sur l'onglet Retraits", () => {
    for (const status of ["reserved", "picked_up", "expired"]) {
      expect(ordersHref(status), status).toBe(`/admin/commandes?type=pickup&status=${status}`);
    }
  });

  it("sans état : la page Livraisons", () => {
    expect(ordersHref()).toBe("/admin/livraisons");
  });
});

describe("les titres de la barre latérale (02/12)", () => {
  const summary = (role: Parameters<typeof navGroups>[0]) => navGroups(role).map((group) => [group.title, group.sections.map((section) => section.key)]);

  it("range toutes les sections de la barre de l'admin sous trois titres", () => {
    expect(summary("admin")).toEqual([
      ["Au quotidien", ["accueil", "vente", "commandes"]],
      ["Stock et atelier", ["catalogue", "atelier"]],
      ["Suivi", ["statistiques", "clients"]],
    ]);
  });

  it("ne montre pas une section fermée, et pas de titre sans section", () => {
    expect(summary("technician")).toEqual([["Mon travail", ["atelier"]]]);
    expect(navGroups("customer")).toEqual([]);
  });
});
