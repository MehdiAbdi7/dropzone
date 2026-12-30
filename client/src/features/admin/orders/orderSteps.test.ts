import { describe, expect, it } from "vitest";
import { initialStep, orderSteps, stepPosition, orderTone, windowTone } from "./orderSteps";

const labels = (type: "delivery" | "pickup", status: Parameters<typeof orderSteps>[1]) =>
  orderSteps(type, status).map((step) => `${step.label}:${step.state}`);

describe("orderSteps", () => {
  it("une livraison à confirmer : première étape en cours, les autres à venir", () => {
    expect(labels("delivery", "pending")).toEqual([
      "À confirmer:current",
      "En préparation:upcoming",
      "Expédiée:upcoming",
      "Livrée:upcoming",
      "Encaissée:upcoming",
    ]);
  });

  it("une livraison expédiée : deux étapes faites, la troisième en cours", () => {
    expect(labels("delivery", "shipped")).toEqual([
      "À confirmer:done",
      "En préparation:done",
      "Expédiée:current",
      "Livrée:upcoming",
      "Encaissée:upcoming",
    ]);
  });

  it("une livraison encaissée : tout est fait, la dernière étape n'est plus « en cours »", () => {
    expect(orderSteps("delivery", "collected").every((step) => step.state === "done")).toBe(true);
  });

  it("un retrait a deux étapes", () => {
    expect(labels("pickup", "reserved")).toEqual(["Réservée:current", "Récupérée:upcoming"]);
    expect(labels("pickup", "picked_up")).toEqual(["Réservée:done", "Récupérée:done"]);
  });

  it("une réservation avec avance a trois étapes : Réservée, Confirmée (avance reçue), Récupérée (20/12)", () => {
    const steps = (status: Parameters<typeof orderSteps>[1], confirmed: boolean) =>
      orderSteps("pickup", status, { unlimited: true, confirmed }).map((step) => `${step.label}:${step.state}`);
    expect(steps("reserved", false)).toEqual(["Réservée:current", "Confirmée:upcoming", "Récupérée:upcoming"]);
    expect(steps("reserved", true)).toEqual(["Réservée:done", "Confirmée:current", "Récupérée:upcoming"]);
    expect(steps("picked_up", true)).toEqual(["Réservée:done", "Confirmée:done", "Récupérée:done"]);
    expect(stepPosition("pickup", "reserved", { unlimited: true, confirmed: true })).toEqual({ label: "Confirmée", at: 1, total: 3 });
    expect(initialStep(orderSteps("pickup", "reserved", { unlimited: true, confirmed: true }))).toBe(1);
  });

  it("une sortie (annulée, retournée, expirée) ajoute une pastille de sortie et grise les étapes", () => {
    expect(labels("delivery", "returned")).toEqual([
      "À confirmer:upcoming",
      "En préparation:upcoming",
      "Expédiée:upcoming",
      "Livrée:upcoming",
      "Encaissée:upcoming",
      "Retournée:exit",
    ]);
    expect(labels("pickup", "expired").at(-1)).toBe("Expirée:exit");
    expect(labels("pickup", "cancelled").at(-1)).toBe("Annulée:exit");
  });
});

describe("initialStep", () => {
  it("ouvre sur l'étape où en est la commande", () => {
    expect(initialStep(orderSteps("delivery", "pending"))).toBe(0);
    expect(initialStep(orderSteps("delivery", "shipped"))).toBe(2);
    expect(initialStep(orderSteps("delivery", "delivered"))).toBe(3);
  });

  it("une commande terminée ouvre sur sa dernière étape", () => {
    expect(initialStep(orderSteps("delivery", "collected"))).toBe(4);
    expect(initialStep(orderSteps("pickup", "picked_up"))).toBe(1);
  });

  it("une commande sortie ouvre sur sa pastille de sortie", () => {
    expect(initialStep(orderSteps("delivery", "cancelled"))).toBe(5);
    expect(initialStep(orderSteps("pickup", "expired"))).toBe(2);
  });
});

describe("stepPosition", () => {
  it("dit où en est la commande : sa position dans le circuit et le nom de l'étape", () => {
    expect(stepPosition("delivery", "pending")).toEqual({ label: "À confirmer", at: 0, total: 5 });
    expect(stepPosition("delivery", "shipped")).toEqual({ label: "Expédiée", at: 2, total: 5 });
    expect(stepPosition("delivery", "collected")).toEqual({ label: "Encaissée", at: 4, total: 5 });
    expect(stepPosition("pickup", "reserved")).toEqual({ label: "Réservée", at: 0, total: 2 });
  });

  it("une sortie n'a pas de position : seulement son nom", () => {
    expect(stepPosition("delivery", "returned")).toMatchObject({ label: "Retournée" });
    expect(stepPosition("pickup", "expired")).toMatchObject({ label: "Expirée" });
  });

  it("une vente au magasin n'a pas d'étapes : son état tel quel", () => {
    expect(stepPosition("in_store", "picked_up")).toMatchObject({ label: "Récupérée" });
  });
});

describe("orderTone", () => {
  it("met en rouge ce que le magasin doit faire, en ambre ce qu'il attend, en vert ce qui est fini", () => {
    expect(orderTone("pending")).toBe("red");
    expect(orderTone("delivered")).toBe("amber");
    expect(orderTone("shipped")).toBe("blue");
    expect(orderTone("collected")).toBe("green");
    expect(orderTone("cancelled")).toBe("muted");
  });
});

describe("windowTone", () => {
  it("la fenêtre a la couleur de la colonne de sa commande", () => {
    const advance = { status: "reserved", reservationMode: "unlimited" } as const;
    expect(windowTone({ status: "pending" })).toBe("red");
    expect(windowTone({ status: "shipped" })).toBe("blue");
    expect(windowTone(advance)).toBe("red");
    expect(windowTone({ ...advance, baridiSharedAt: "2026-12-30" })).toBe("amber");
    expect(windowTone({ ...advance, advancePaidAt: "2026-12-30" })).toBe("blue");
    expect(windowTone({ status: "reserved", reservationMode: "two_days" })).toBe("blue");
  });
});
