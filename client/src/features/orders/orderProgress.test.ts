import { describe, expect, it } from "vitest";
import { orderProgress, snakePoints, totalLabel } from "./orderProgress";

// Le serpent du suivi (04/12, demande de Mehdi) : tant que la commande n'est pas terminée, les étapes finies sont
// en bleu et l'étape en cours en rouge ; terminée, tout est vert et la page le dit.
const delivery = (status: Parameters<typeof orderProgress>[0]["status"]) => orderProgress({ type: "delivery", status });
const states = (progress: ReturnType<typeof orderProgress>) => (progress.kind === "stopped" ? [] : progress.steps.map((step) => step.state));

describe("orderProgress", () => {
  it("une commande expédiée : les étapes d'avant sont finies, l'expédition est en cours", () => {
    const progress = delivery("shipped");
    expect(progress.kind).toBe("ongoing");
    expect(states(progress)).toEqual(["done", "done", "current", "upcoming"]);
  });

  it("une commande en attente : seule la première étape est en cours", () => {
    expect(states(delivery("pending"))).toEqual(["current", "upcoming", "upcoming", "upcoming"]);
  });

  it("une commande livrée est terminée : toutes les étapes sont finies", () => {
    const progress = delivery("delivered");
    expect(progress.kind).toBe("finished");
    expect(states(progress)).toEqual(["done", "done", "done", "done"]);
  });

  it("une commande encaissée est terminée aussi (avant, aucune étape ne s'allumait)", () => {
    expect(delivery("collected")).toEqual(delivery("delivered"));
  });

  it("une réservation récupérée est terminée, avec son propre titre", () => {
    const progress = orderProgress({ type: "pickup", status: "picked_up" });
    expect(progress.kind).toBe("finished");
    expect(states(progress)).toEqual(["done", "done"]);
    expect(progress.kind === "finished" && progress.title).toBe("Commande terminée : récupérée et payée");
  });

  it("une réservation en cours", () => {
    expect(states(orderProgress({ type: "pickup", status: "reserved" }))).toEqual(["current", "upcoming"]);
  });

  it("une réservation avec avance a trois étapes, Confirmée s'allume quand l'avance est reçue", () => {
    const order = { type: "pickup", status: "reserved", reservationMode: "unlimited" } as const;
    const waiting = orderProgress(order);
    expect(waiting.kind === "ongoing" && waiting.steps.map((step) => step.title)).toEqual(["Réservée", "Confirmée", "Récupérée"]);
    expect(states(waiting)).toEqual(["current", "upcoming", "upcoming"]);
    expect(states(orderProgress({ ...order, advancePaidAt: "2026-12-21T10:00:00.000Z" }))).toEqual(["done", "current", "upcoming"]);
    expect(states(orderProgress({ ...order, status: "picked_up", advancePaidAt: "2026-12-21T10:00:00.000Z" }))).toEqual(["done", "done", "done"]);
  });

  it.each(["cancelled", "expired", "returned"] as const)("une commande %s s'arrête : un message, pas de serpent", (status) => {
    expect(delivery(status).kind).toBe("stopped");
  });
});

describe("totalLabel", () => {
  it("ne dit « payé » qu'une fois la commande terminée", () => {
    expect(totalLabel({ type: "delivery", status: "shipped" })).toBe("Total à payer à la livraison");
    expect(totalLabel({ type: "delivery", status: "collected" })).toBe("Total payé à la livraison");
    expect(totalLabel({ type: "pickup", status: "reserved" })).toBe("Total à payer au magasin");
    expect(totalLabel({ type: "pickup", status: "picked_up" })).toBe("Total payé au magasin");
  });

  it("avec une avance, le total n'est pas tout à payer au magasin", () => {
    const order = { type: "pickup", reservationMode: "unlimited", advanceAmount: 20_000 } as const;
    expect(totalLabel({ ...order, status: "reserved" })).toBe("Total de la commande");
    expect(totalLabel({ ...order, status: "picked_up", advancePaidAt: "2026-11-16T10:00:00.000Z" })).toBe("Total payé");
  });

  it("une commande arrêtée n'annonce aucun paiement", () => {
    expect(totalLabel({ type: "delivery", status: "returned" })).toBe("Total de la commande");
  });
});

describe("snakePoints", () => {
  it("place chaque étape au milieu de sa colonne, une fois en haut, une fois en bas", () => {
    expect(snakePoints(4)).toEqual([
      { x: 12.5, y: 30 },
      { x: 37.5, y: 70 },
      { x: 62.5, y: 30 },
      { x: 87.5, y: 70 },
    ]);
  });
});
