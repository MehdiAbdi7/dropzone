import { describe, expect, it } from "vitest";
import { roleCanCall } from "../src/middlewares/access.js";

// Les commandes d'un client depuis la page Clients (28/12) : un client sans compte a un numéro négatif.
describe("les commandes d'un client", () => {
  it.each(["order_manager", "store_manager"] as const)("s'ouvrent au rôle %s, avec ou sans compte", (role) => {
    expect(roleCanCall(role, "GET", "/customers/12/orders")).toBe(true);
    expect(roleCanCall(role, "GET", "/customers/-12/orders")).toBe(true);
  });

  it("restent fermées au technicien, et supprimer un client reste au Gérant", () => {
    expect(roleCanCall("technician", "GET", "/customers/-12/orders")).toBe(false);
    expect(roleCanCall("order_manager", "DELETE", "/customers/-12")).toBe(false);
  });
});
