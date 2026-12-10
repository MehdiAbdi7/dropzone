import { describe, expect, it } from "vitest";
import { kindOf, nextSeq, offlineAnswer, offlineBlock, offlineReference, outcomeOf, requestOf, sendableBy, type QueuedOp } from "./plan";

const op = (over: Partial<QueuedOp> = {}): QueuedOp => ({
  clientId: "9b2f3c1e-0000-4000-8000-000000000001",
  kind: "order",
  url: "/admin/sales",
  body: {},
  soldAt: "2026-12-09T13:12:00.000Z",
  device: 2,
  seq: 3,
  reference: "091226-H2-03",
  userId: 7,
  ...over,
});

describe("sendableBy", () => {
  it("ne laisse partir que les ventes du compte connecté", () => {
    const mine = op();
    const theirs = op({ userId: 9, clientId: "autre" });
    expect(sendableBy([mine, theirs], 7)).toEqual({ mine: [mine], others: [theirs] });
  });
  it("sans compte connu, rien ne part", () => {
    expect(sendableBy([op()], null)).toEqual({ mine: [], others: [op()] });
  });
  it("refuse une adresse qui n'est pas une création autorisée, ou qui ne va pas avec son genre", () => {
    const wrongUrl = op({ url: "/admin/cash/close" });
    const wrongKind = op({ url: "/admin/repairs", kind: "order" });
    expect(sendableBy([wrongUrl, wrongKind], 7).mine).toEqual([]);
  });
});

describe("kindOf", () => {
  it("reconnaît les quatre créations, et rien d'autre", () => {
    expect(kindOf("POST", "/admin/sales")).toBe("order");
    expect(kindOf("POST", "/admin/exchanges")).toBe("order");
    expect(kindOf("POST", "/admin/orders")).toBe("order");
    expect(kindOf("POST", "/admin/repairs")).toBe("repair");
    expect(kindOf("post", "/admin/repairs")).toBe("repair");
    expect(kindOf("GET", "/admin/sales")).toBeNull();
    expect(kindOf(undefined, "/admin/sales")).toBeNull();
    expect(kindOf("PATCH", "/admin/repairs")).toBeNull();
    expect(kindOf("POST", "/admin/repairs/4/parts")).toBeNull();
    expect(kindOf("POST", "/admin/cash/open")).toBeNull();
  });
});

describe("offlineReference", () => {
  it("écrit le jour d'Alger, le téléphone et le numéro sur deux chiffres", () => {
    expect(offlineReference("order", new Date("2026-12-09T13:12:00Z"), 2, 3)).toBe("091226-H2-03");
    expect(offlineReference("order", new Date("2026-12-09T13:12:00Z"), 12, 105)).toBe("091226-H12-105");
  });
  it("préfixe les réparations par R-", () => {
    expect(offlineReference("repair", new Date("2026-12-09T13:12:00Z"), 1, 1)).toBe("R-091226-H1-01");
  });
  it("prend le jour d'Alger (UTC+1), pas celui de UTC", () => {
    expect(offlineReference("order", new Date("2026-12-09T23:30:00Z"), 1, 1)).toBe("101226-H1-01");
  });
});

describe("nextSeq", () => {
  it("commence à 1 et continue sans trou", () => {
    expect(nextSeq(undefined)).toBe(1);
    expect(nextSeq(1)).toBe(2);
    expect(nextSeq(99)).toBe(100);
  });
});

describe("offlineBlock", () => {
  it("n'envoie que ce que le serveur attend", () => {
    expect(offlineBlock(op())).toEqual({ clientId: "9b2f3c1e-0000-4000-8000-000000000001", soldAt: "2026-12-09T13:12:00.000Z", device: 2, seq: 3 });
  });
});

describe("outcomeOf", () => {
  it("une réponse positive termine l'opération, un renvoi déjà reçu aussi", () => {
    expect(outcomeOf(201)).toEqual({ kind: "done" });
    expect(outcomeOf(200)).toEqual({ kind: "done" });
  });
  it("un refus définitif garde l'opération avec son message", () => {
    expect(outcomeOf(409, "Stock insuffisant")).toEqual({ kind: "refused", message: "Stock insuffisant" });
    expect(outcomeOf(400)).toEqual({ kind: "refused", message: "Refusée par le serveur (400)" });
  });
  it("réseau absent, serveur qui démarre ou session expirée : on réessaiera", () => {
    for (const status of ["network", 401, 403, 408, 429, 500, 502, 503] as const) {
      expect(outcomeOf(status).kind, String(status)).toBe("later");
    }
  });
});

describe("offlineAnswer", () => {
  it("rend le numéro définitif et la marque hors ligne", () => {
    expect(offlineAnswer(op())).toMatchObject({ id: 0, reference: "091226-H2-03", dailyNumber: 20_003, offline: true, status: "picked_up", type: "in_store" });
  });
  it("une commande par téléphone attend sa confirmation, une réservation reste une réservation", () => {
    expect(offlineAnswer(op({ url: "/admin/orders", body: { fulfillment: "pickup" } }))).toMatchObject({ status: "pending", type: "pickup" });
    expect(offlineAnswer(op({ url: "/admin/orders", body: { fulfillment: "delivery" } }))).toMatchObject({ type: "delivery" });
  });
  it("une réparation reçoit le numéro R- et l'étape « reçue »", () => {
    expect(offlineAnswer(op({ kind: "repair", url: "/admin/repairs", reference: "R-091226-H2-03" }))).toMatchObject({ reference: "R-091226-H2-03", status: "received", offline: true });
  });
});

describe("un geste en attente", () => {
  const step = op({ kind: "action", method: "POST", url: "/admin/repairs/7/status", body: { status: "quote" }, seq: 0 });

  it("part avec son identifiant et l'heure du geste", () => {
    expect(requestOf(step)).toEqual({ method: "POST", url: "/admin/repairs/7/status", body: { status: "quote", offlineAction: { id: step.clientId, at: step.soldAt } } });
    expect(requestOf(op())).toEqual({ method: "POST", url: "/admin/sales", body: { offline: offlineBlock(op()) } });
  });
  it("seuls les gestes autorisés sont renvoyés", () => {
    expect(sendableBy([step], 7).mine).toEqual([step]);
    expect(sendableBy([{ ...step, method: "DELETE" }], 7).mine).toEqual([]);
  });
});
