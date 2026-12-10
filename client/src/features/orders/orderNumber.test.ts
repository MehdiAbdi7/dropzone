import { describe, expect, it } from "vitest";
import { orderNumberFrom } from "./orderNumber";

describe("orderNumberFrom : le numéro lu dans l'adresse de la confirmation", () => {
  it("garde le numéro actuel, avec son tiret", () => {
    expect(orderNumberFrom("101226-01")).toBe("101226-01");
  });

  it("garde l'ancien numéro, en chiffres seuls", () => {
    expect(orderNumberFrom("1042")).toBe("1042");
  });

  it("refuse tout le reste : ce texte vient de l'adresse et s'affiche dans la page", () => {
    for (const wrong of [null, "", "abc", "101226-", "-01", "101226-01<b>"]) expect(orderNumberFrom(wrong)).toBeUndefined();
  });
});
