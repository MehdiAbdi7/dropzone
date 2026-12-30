import { describe, expect, it } from "vitest";
import { algiersDate } from "@/lib/algiersTime";
import { localId } from "./actions";
import { viewWithPending } from "./overlay";
import type { QueuedOp } from "./plan";

const CREATE = "11111111-0000-4000-8000-000000000001";
let order = 0;
const op = (over: Partial<QueuedOp> & { url: string }): QueuedOp => ({
  clientId: `22222222-0000-4000-8000-00000000000${++order}`,
  kind: "action",
  method: "POST",
  body: {},
  soldAt: `2026-12-10T10:0${order}:00.000Z`,
  device: 0,
  seq: 0,
  reference: "R-1004",
  userId: 1,
  ...over,
});

const fiche = {
  id: 7, number: 1004, reference: "R-1004", status: "received", fullName: "Karim Test", phone: "0661000000", deviceName: "iPhone 12",
  underWarranty: false, createdAt: "2026-12-10T08:00:00.000Z", offlineSyncedAt: null, partsCount: 0, refused: false, total: 0,
  issue: "Écran cassé", laborPrice: null, amountDue: 0, parts: [], events: [], nextStatuses: ["quote", "in_repair"],
};
const kept: Record<string, unknown> = {
  "/admin/repairs/7": { data: fiche },
  "/admin/repairs?stage=new": { data: [fiche] },
  "/admin/repairs?stage=ongoing": { data: [] },
  "/admin/parts": { data: [{ id: 3, name: "Écran iPhone 12", purchasePrice: 4000, salePrice: 7000, stock: 2 }] },
};
const read = async (key: string) => kept[key] ?? null;
type View = { data: Record<string, unknown> & { parts: Record<string, unknown>[] } };
const detail = async (key: string, ops: QueuedOp[]) => ((await viewWithPending(key, ops, read)) as View).data;
const list = async (key: string, ops: QueuedOp[]) => ((await viewWithPending(key, ops, read)) as { data: { reference: string; status: string; total: number }[] }).data;

describe("une fiche avec des gestes en attente", () => {
  const price = op({ url: "/admin/repairs/7", method: "PATCH", body: { laborPrice: 3000 } });
  const part = op({ url: "/admin/repairs/7/parts", body: { partId: 3, quantity: 1 } });
  const quote = op({ url: "/admin/repairs/7/status", body: { status: "quote" } });

  it("montre le prix, la pièce et la nouvelle étape", async () => {
    const shown = await detail("/admin/repairs/7", [price, part, quote]);
    expect(shown).toMatchObject({ status: "quote", laborPrice: 3000, amountDue: 10_000, total: 10_000, nextStatuses: ["in_repair", "to_return"] });
    expect(shown.parts).toMatchObject([{ name: "Écran iPhone 12", quantity: 1, unitPrice: 7000, consumed: false }]);
    expect(shown.events).toMatchObject([{ status: "quote", createdAt: quote.soldAt, userId: 1 }]);
  });

  it("change d'onglet dans la liste et les compteurs", async () => {
    expect(await list("/admin/repairs?stage=new", [quote])).toEqual([]);
    expect(await list("/admin/repairs?stage=ongoing", [quote])).toMatchObject([{ reference: "R-1004", status: "quote" }]);
    expect(((await viewWithPending("/admin/repairs/counts", [quote], read)) as View).data).toMatchObject({ open: 1, new: 0, ongoing: 1, quote: 1 });
  });

  it("ignore un geste refusé par le serveur", async () => {
    expect((await detail("/admin/repairs/7", [{ ...quote, problem: "non" }])).status).toBe("received");
  });
});

describe("une fiche créée hors ligne", () => {
  const create = op({
    clientId: CREATE, kind: "repair", url: "/admin/repairs", reference: "R-101226-H2-01",
    body: { fullName: "Nadia Essai", phone: "0550123456", deviceName: "Galaxy S23", issue: "Batterie" },
  });
  const id = localId(CREATE);

  it("apparaît dans les nouvelles avec son numéro, se cherche et s'ouvre", async () => {
    expect((await list("/admin/repairs?stage=new", [create])).map((row) => row.reference)).toEqual(["R-101226-H2-01", "R-1004"]);
    expect((await list("/admin/repairs?q=nadia&stage=new", [create])).map((row) => row.reference)).toEqual(["R-101226-H2-01"]);
    expect(await detail(`/admin/repairs/${id}`, [create])).toMatchObject({ id, status: "received", issue: "Batterie", fullName: "Nadia Essai" });
  });

  it("avance comme une autre", async () => {
    const steps = op({ url: `/admin/repairs/${id}/status`, body: { status: "in_repair" } });
    expect(await detail(`/admin/repairs/${id}`, [create, steps])).toMatchObject({ status: "in_repair", nextStatuses: ["ready"] });
    expect((await list("/admin/repairs?stage=ongoing", [create, steps])).map((row) => row.reference)).toEqual(["R-101226-H2-01"]);
  });
});

describe("sans rien en attente", () => {
  it("rend ce qui est gardé tel quel, ou rien", async () => {
    expect(await viewWithPending("/admin/repairs/7", [], read)).toBe(kept["/admin/repairs/7"]);
    expect(await viewWithPending("/admin/repairs/99", [], read)).toBeNull();
  });
});

// La « Liste des réparations » (30/12) : toutes celles en cours, et celles rendues aujourd'hui.
describe("la liste des réparations du jour sans réseau", () => {
  const now = new Date().toISOString();
  const day = algiersDate(new Date());

  it("retrouve les fiches en cours même sans rien en attente", async () => {
    expect(await list("/admin/repairs?stage=open", [])).toMatchObject([{ reference: "R-1004" }]);
  });

  it("dit qu'elle ne sait pas si la liste des rendues n'a jamais été gardée", async () => {
    expect(await viewWithPending("/admin/repairs?stage=today", [], read)).toBeNull();
  });

  it("oublie celles rendues un autre jour", async () => {
    const rows = { data: [{ ...fiche, id: 8, status: "returned", returnedOn: `${day}T00:00:00.000Z` }, { ...fiche, id: 9, status: "returned", returnedOn: "2026-01-01T00:00:00.000Z" }] };
    const withToday = async (key: string) => (key === "/admin/repairs?stage=today" ? rows : read(key));
    expect(((await viewWithPending("/admin/repairs?stage=today", [], withToday)) as { data: { id: number }[] }).data.map((row) => row.id)).toEqual([8]);
  });

  it("ajoute celle qu'on vient de rendre hors ligne", async () => {
    const back = op({ url: "/admin/repairs/7/status", body: { status: "returned" }, soldAt: now });
    expect(await list("/admin/repairs?stage=today", [back])).toMatchObject([{ reference: "R-1004", status: "returned" }]);
    expect(await list("/admin/repairs?stage=open", [back])).toEqual([]);
  });
});
