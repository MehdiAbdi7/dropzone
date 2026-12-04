import { describe, expect, it } from "vitest";
import { changesShop, failedReadIsEmpty } from "./shopCache";

describe("failedReadIsEmpty", () => {
  it("un produit introuvable reste une réponse vide, comme avant", () => {
    expect(failedReadIsEmpty({ status: 404 }, false)).toBe(true);
  });

  it("API en panne pendant un rafraîchissement : on échoue, pour garder la dernière bonne page", () => {
    expect(failedReadIsEmpty({ status: 500 }, false)).toBe(false);
    expect(failedReadIsEmpty({ status: 502 }, false)).toBe(false);
    expect(failedReadIsEmpty({ status: 429 }, false)).toBe(false);
    expect(failedReadIsEmpty({ error: new TypeError("fetch failed") }, false)).toBe(false);
  });

  it("à la construction du site, une API muette ne bloque pas : la page est refaite ensuite", () => {
    expect(failedReadIsEmpty({ status: 502 }, true)).toBe(true);
    expect(failedReadIsEmpty({ error: new TypeError("fetch failed") }, true)).toBe(true);
  });
});

describe("changesShop", () => {
  it("une écriture du back-office peut changer la boutique", () => {
    expect(changesShop({ url: "/admin/products/3", method: "PATCH" })).toBe(true);
    expect(changesShop({ url: "/admin/stage", method: "put" })).toBe(true);
    expect(changesShop({ url: "/admin/brands/2", method: "DELETE" })).toBe(true);
  });

  it("une lecture ne change rien", () => {
    expect(changesShop("/admin/products")).toBe(false);
    expect(changesShop({ url: "/admin/products" })).toBe(false);
    expect(changesShop({ url: "/admin/products", method: "GET" })).toBe(false);
  });

  it("une écriture publique (compte, aperçu du panier, commande) n'est pas concernée", () => {
    expect(changesShop({ url: "/orders/preview", method: "POST" })).toBe(false);
    expect(changesShop({ url: "/auth/login", method: "POST" })).toBe(false);
  });
});
