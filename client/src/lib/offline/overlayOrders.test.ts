import { describe, expect, it } from "vitest";
import { localId } from "./actions";
import { viewWithPending } from "./overlay";
import type { KnownItem } from "./pending";
import type { QueuedOp } from "./plan";

const CREATE = "33333333-0000-4000-8000-000000000001";
let count = 0;
const op = (over: Partial<QueuedOp> & { url: string }): QueuedOp => ({
  clientId: `44444444-0000-4000-8000-00000000000${++count}`,
  kind: "action",
  method: "POST",
  body: {},
  soldAt: `2026-12-10T10:0${count % 10}:00.000Z`,
  device: 0,
  seq: 0,
  reference: "x",
  userId: 1,
  ...over,
});

const order = (id: number, type: string, status: string, total: number) => ({
  id, number: 100 + id, reference: `101226-0${id}`, type, status, fullName: `Client ${id}`, phone: "0550000000", total, createdAt: `2026-12-10T08:0${id}:00.000Z`,
});
const delivery = order(1, "delivery", "pending", 40_000);
const pickup = order(2, "pickup", "reserved", 30_000);
const detail = (row: ReturnType<typeof order>) => ({ data: { ...row, items: [{ id: 9, unitPrice: row.total, quantity: 1 }], shippingFee: 0, subtotal: row.total, payments: [], paid: 0, allowedTransitions: [] } });

const day = {
  data: {
    date: "2026-12-10",
    day: { openingFloat: 5000, countedCash: null, openedAt: "2026-12-10T08:00:00.000Z", closedAt: null },
    summary: { openingFloat: 5000, cashIn: 0, expectedCash: 5000, byMethod: { cash: 0, baridimob: 0 }, total: 0, countedCash: null, entered: null, gap: null },
    movements: [], deliveriesCollected: 0, reopenings: [],
  },
};
const kept: Record<string, unknown> = {
  "/admin/orders?limit=50&page=1&sort=newest": { data: [pickup, delivery] },
  "/admin/orders?limit=50&page=1&sort=newest&stage=new": { data: [delivery] },
  "/admin/orders/1": detail(delivery),
  "/admin/orders/2": detail(pickup),
  "/admin/cash/today": day,
};
const read = async (key: string) => kept[key] ?? null;
const known = new Map<string, KnownItem>([["IP-1", { productName: "iPhone 13", options: {}, price: 90_000 }]]);
const view = async <Data>(key: string, ops: QueuedOp[]) => ((await viewWithPending(key, ops, read, known)) as { data: Data }).data;

describe("les commandes hors ligne", () => {
  const confirm = op({ url: "/admin/orders/1/status", method: "PATCH", body: { status: "confirmed" } });

  it("montre la nouvelle étape et les boutons qui suivent", async () => {
    expect(await view("/admin/orders/1", [confirm])).toMatchObject({ status: "confirmed", allowedTransitions: ["shipped", "cancelled"] });
  });

  it("refait chaque liste et son total à partir de ce qui est gardé", async () => {
    const fresh = await viewWithPending("/admin/orders?limit=1&page=1&stage=new&type=delivery", [confirm], read, known);
    expect(fresh).toMatchObject({ data: [], pagination: { total: 0 } });
    expect(await view("/admin/orders?page=1&sort=newest&stage=ongoing&type=delivery", [confirm])).toMatchObject([{ id: 1, status: "confirmed" }]);
    expect(await view("/admin/orders?page=1&q=client%202&sort=newest", [])).toMatchObject([{ id: 2 }]);
  });

  it("une commande prise hors ligne s'ouvre et avance", async () => {
    const create = op({
      clientId: CREATE, kind: "order", url: "/admin/orders", reference: "101226-H2-01",
      body: { fulfillment: "delivery", fullName: "Nadia", phone: "0551", wilaya: "Alger", lines: [{ reference: "IP-1", quantity: 1 }], shippingFee: 500 },
    });
    const id = localId(CREATE);
    expect(await view("/admin/orders?page=1&sort=newest&stage=new&type=delivery", [create])).toMatchObject([{ id, reference: "101226-H2-01", total: 90_500 }, { id: 1 }]);
    expect(await view(`/admin/orders/${id}`, [create])).toMatchObject({ status: "pending", total: 90_500, items: [{ name: "iPhone 13", unitPrice: 90_000 }] });
    // La liste « depuis l'ouverture » ne la répète pas : elle est déjà dans « En attente d'envoi ».
    expect(await view("/admin/orders?limit=50&page=1&sort=newest&type=delivery", [create])).toMatchObject([{ id: 1 }]);
  });
});

describe("la caisse hors ligne", () => {
  type Cash = { day: unknown; summary: Record<string, unknown>; movements: unknown[] };

  it("compte les ventes en attente et la réservation encaissée", async () => {
    const sale = op({ kind: "order", url: "/admin/sales", body: { method: "cash", lines: [{ reference: "IP-1", quantity: 1 }] } });
    const collected = op({ url: "/admin/orders/2/pickup", body: { method: "baridimob" } });
    const cash = await view<Cash>("/admin/cash/today", [sale, collected]);
    expect(cash.summary).toMatchObject({ cashIn: 90_000, expectedCash: 95_000, total: 120_000, byMethod: { cash: 90_000, baridimob: 30_000 } });
    expect(cash.movements).toHaveLength(2);
  });

  it("se ferme avec le montant compté", async () => {
    const close = op({ url: "/admin/cash/close", body: { countedCash: 4900 } });
    const cash = await view<Cash>("/admin/cash/today", [close]);
    expect(cash.day).toMatchObject({ countedCash: 4900, closedAt: close.soldAt });
    expect(cash.summary).toMatchObject({ countedCash: 4900, entered: -100, gap: -100 });
  });

  it("ne redemande plus le comptage d'un jour déjà compté hors ligne", async () => {
    const yesterday = { data: { ...day.data, toCount: [{ date: "2026-12-09", expectedCash: 8000 }] } };
    const close = op({ url: "/admin/cash/close", body: { countedCash: 8000, date: "2026-12-09" } });
    const cash = (await viewWithPending("/admin/cash/today", [close], async () => yesterday, known)) as { data: Cash & { toCount: unknown[] } };
    expect(cash.data.toCount).toEqual([]);
    expect(cash.data.day).toMatchObject({ countedCash: null });
  });

  it("s'ouvre sans réseau quand elle ne l'était pas", async () => {
    const closed = { data: { ...day.data, day: null, summary: null } };
    const open = op({ url: "/admin/cash/open", body: { openingFloat: 2000 } });
    const cash = (await viewWithPending("/admin/cash/today", [open], async () => closed, known)) as { data: Cash };
    expect(cash.data.day).toMatchObject({ openingFloat: 2000, openedAt: open.soldAt });
    expect(cash.data.summary).toMatchObject({ expectedCash: 2000 });
  });
});
