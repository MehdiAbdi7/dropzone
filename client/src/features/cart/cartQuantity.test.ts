import { describe, expect, it } from "vitest";
import type { Variant } from "@/types/api";
import { FREE_SHIPPING_FROM } from "@/config/shipping";
import { buyNote, clampQuantity, quantityLimit, showCartBar } from "./cartQuantity";

const variant = (stock: number, condition: Variant["condition"] = "new") => ({ stock, condition }) as Variant;

describe("quantityLimit", () => {
  it("laisse prendre tout le stock d'un neuf, jamais plus", () => {
    expect(quantityLimit(variant(4), 0)).toBe(4);
  });

  it("retire ce qui est déjà au panier", () => {
    expect(quantityLimit(variant(4), 3)).toBe(1);
    expect(quantityLimit(variant(4), 4)).toBe(0);
  });

  it("garde la limite de 10 par ligne", () => {
    expect(quantityLimit(variant(25), 0)).toBe(10);
  });

  it("limite une occasion au stock disponible", () => {
    expect(quantityLimit(variant(1, "refurbished"), 0)).toBe(1);
    expect(quantityLimit(variant(1, "refurbished"), 1)).toBe(0);
    expect(quantityLimit(variant(4, "refurbished"), 0)).toBe(4);
    expect(quantityLimit(variant(4, "refurbished"), 3)).toBe(1);
  });

  it("ne descend jamais sous zéro", () => {
    expect(quantityLimit(variant(2), 5)).toBe(0);
  });
});

describe("clampQuantity", () => {
  it("ramène la quantité dans la limite, au moins 1", () => {
    expect(clampQuantity(3, 1)).toBe(1);
    expect(clampQuantity(0, 4)).toBe(1);
    expect(clampQuantity(2, 4)).toBe(2);
  });

  it("vaut 0 quand plus rien n'est possible", () => {
    expect(clampQuantity(2, 0)).toBe(0);
  });
});

describe("showCartBar", () => {
  it("montre la barre dans la boutique, pas sur la commande", () => {
    expect(showCartBar("/boutique")).toBe(true);
    expect(showCartBar("/commande")).toBe(false);
    expect(showCartBar("/panier")).toBe(false);
    expect(showCartBar("/commande/confirmation")).toBe(false);
  });

  it("laisse libres les pages où l'on lit ou saisit", () => {
    expect(showCartBar("/conditions-generales-de-vente")).toBe(false);
    expect(showCartBar("/mentions-legales")).toBe(false);
    expect(showCartBar("/suivi")).toBe(false);
  });

  it("ne recouvre pas le bouton « Commander » d'une fiche produit", () => {
    expect(showCartBar("/produits/iphone-17-pro-max/couleurs")).toBe(false);
    expect(showCartBar("/produits/air-pods-5")).toBe(false);
  });
});

describe("buyNote", () => {
  const note = (patch: Partial<Parameters<typeof buyNote>[0]>) =>
    buyNote({ price: FREE_SHIPPING_FROM, quantity: 1, limit: 3, inCart: 0, ...patch }).replaceAll(/[\u00a0\u202f]/g, " ");

  it("annonce la livraison, offerte ou non", () => {
    expect(note({})).toBe("Livraison offerte");
    expect(note({ price: FREE_SHIPPING_FROM - 1 })).toMatch(/^\+ 600 DA de livraison$/);
  });

  it("détaille un prix multiplié, et dit quand c'est le maximum", () => {
    expect(note({ price: 2000, quantity: 2 })).toBe("2 × 2 000 DA");
    expect(note({ price: 2000, quantity: 3 })).toBe("3 × 2 000 DA, le maximum");
  });

  it("dit d'abord ce qui est déjà au panier", () => {
    expect(note({ inCart: 1, limit: 2 })).toBe("1 déjà au panier, encore 2 possibles");
    expect(note({ inCart: 3, limit: 0, quantity: 0 })).toBe("3 au panier, c'est le maximum");
  });
});
