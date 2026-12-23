import { describe, expect, it } from "vitest";
import { isEntryPage, pageHead } from "./pageHead";
import { SECTIONS } from "./navConfig";

describe("l'en-tête des pages", () => {
  it("donne un titre et une phrase à chaque page du menu et à chaque onglet", () => {
    const hrefs = SECTIONS.flatMap((section) => [section.href, ...(section.tabs ?? []).map((tab) => tab.href)]).map((href) => href.split("?")[0]);
    for (const href of [...hrefs, "/admin/reglages", "/admin/compte", "/admin/notifications"]) {
      // Le tableau de bord dit bonjour et la date : sa phrase vient de la page.
      if (href === "/admin") continue;
      const head = pageHead(href, "admin");
      expect(head.title, href).not.toBe("Back-office");
      expect(head.hint, href).not.toBe("");
    }
  });

  it("ne confond pas « Mon compte » et « Comptes »", () => {
    expect(pageHead("/admin/compte", "admin").title).toBe("Mon compte");
    expect(pageHead("/admin/comptes", "admin").title).toBe("Comptes");
  });

  it("laisse son titre à une page profonde", () => {
    expect(isEntryPage("/admin/produits", "admin")).toBe(true);
    expect(isEntryPage("/admin/commandes", "admin")).toBe(true);
    expect(isEntryPage("/admin/produits/12", "admin")).toBe(false);
    expect(isEntryPage("/admin/commandes/12", "admin")).toBe(false);
  });
});
