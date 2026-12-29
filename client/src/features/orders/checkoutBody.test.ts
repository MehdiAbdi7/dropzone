import { describe, expect, it } from "vitest";
import { checkoutBody } from "./checkoutBody";

// Le corps envoyé à POST /orders (14/11) : une livraison avec son adresse, un retrait avec son
// jour et son heure, jamais l'adresse (l'API la refuserait comme inutile, et elle n'a pas de sens).
const values = {
  firstName: "Amine",
  lastName: "Test",
  phone: "0555123456",
  wilaya: "Alger",
  commune: "Kouba",
  address: "12 rue des Frères",
  note: "",
  acceptTerms: true,
  acceptLimitations: false,
};
const cart = { items: [{ reference: "IP-NEW-256", quantity: 1 }], cartHash: "a".repeat(64) };

describe("checkoutBody", () => {
  it("une livraison envoie l'adresse et pas de créneau", () => {
    const body = checkoutBody("delivery", values, cart);
    expect(body).toMatchObject({ fulfillment: "delivery", wilaya: "Alger", commune: "Kouba", address: "12 rue des Frères" });
    expect(body).not.toHaveProperty("pickupTime");
  });

  it("une réservation n'envoie que les coordonnées : ni adresse, ni jour, ni heure", () => {
    const body = checkoutBody("pickup", values, cart);
    expect(body).toMatchObject({ fulfillment: "pickup" });
    for (const key of ["wilaya", "address", "pickupDate", "pickupTime", "reservationMode"]) {
      expect(body, key).not.toHaveProperty(key);
    }
  });

  it("n'envoie pas une remarque vide", () => {
    expect(checkoutBody("pickup", values, cart)).not.toHaveProperty("note");
    expect(checkoutBody("pickup", { ...values, note: "Je passe vers 15h" }, cart).note).toBe("Je passe vers 15h");
  });
});

describe("checkoutBody, email", () => {
  it("n'envoie l'email que s'il est rempli", () => {
    expect(checkoutBody("pickup", { ...values, email: "" }, cart)).not.toHaveProperty("email");
    expect(checkoutBody("pickup", { ...values, email: "a@test.dz" }, cart).email).toBe("a@test.dz");
  });
});
