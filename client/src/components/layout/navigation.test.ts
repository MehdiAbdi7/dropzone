import { describe, expect, it } from "vitest";
import { activeBottomKey } from "./navigation";

describe("activeBottomKey", () => {
  it("allume le bon bouton de la barre du bas", () => {
    expect(activeBottomKey("/")).toBe("accueil");
    expect(activeBottomKey("/boutique/telephones")).toBe("boutique");
    expect(activeBottomKey("/suivi")).toBe("suivi");
    expect(activeBottomKey("/compte/commandes/12")).toBe("compte");
    expect(activeBottomKey("/connexion")).toBe("compte");
    expect(activeBottomKey("/panier")).toBe("panier");
  });

  it("compte une fiche produit dans la Boutique", () => {
    expect(activeBottomKey("/produits/iphone-15")).toBe("boutique");
  });

  it("n'allume rien sur les pages sans bouton", () => {
    expect(activeBottomKey("/mentions-legales")).toBeNull();
  });
});
