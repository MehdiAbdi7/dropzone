import { describe, expect, it } from "vitest";
import { actionOf, actionTitle, cashRefusal, localId, retargetUrl, targetsLocal } from "./actions";

describe("actionOf", () => {
  it("reconnaît les gestes qu'on peut faire sans réseau", () => {
    for (const [method, url] of [
      ["POST", "/admin/repairs/7/status"],
      ["PATCH", "/admin/repairs/-12"],
      ["POST", "/admin/repairs/7/parts"],
      ["DELETE", "/admin/repairs/7/parts/3"],
      ["PATCH", "/admin/orders/4/status"],
      ["POST", "/admin/orders/4/collect"],
      ["POST", "/admin/orders/4/advance-received"],
      ["POST", "/admin/cash/open"],
      ["POST", "/admin/cash/close"],
    ]) expect(actionOf(method, url), url).toBe(true);
  });

  it("laisse en ligne ce qui efface, remplace ou modifie une commande", () => {
    for (const [method, url] of [
      ["DELETE", "/admin/repairs/7"],
      ["POST", "/admin/repairs/7/replace"],
      ["PATCH", "/admin/orders/4"],
      ["DELETE", "/admin/orders/4"],
      ["POST", "/admin/cash/reopen"],
      ["GET", "/admin/repairs/7"],
    ]) expect(actionOf(method, url), url).toBe(false);
  });
});

describe("une fiche créée hors ligne", () => {
  it("a un numéro provisoire négatif, remplacé par le vrai à l'envoi", () => {
    const id = localId("9b2f3c1e-1111-4000-8000-000000000001");
    expect(id).toBeLessThan(0);
    expect(Number.isSafeInteger(id)).toBe(true);
    const url = `/admin/repairs/${id}/status`;
    expect(targetsLocal(url)).toBe(true);
    expect(retargetUrl(url, id, 41)).toBe("/admin/repairs/41/status");
    expect(retargetUrl("/admin/repairs/7/status", id, 41)).toBe("/admin/repairs/7/status");
    expect(targetsLocal("/admin/repairs/7/status")).toBe(false);
  });
});

describe("actionTitle", () => {
  it("dit en français ce qui attend", () => {
    expect(actionTitle("POST", "/admin/repairs/7/status", { status: "in_repair" })).toBe("Réparation : En réparation");
    expect(actionTitle("PATCH", "/admin/orders/4/status", { status: "confirmed" })).toBe("Commande : confirmée");
    expect(actionTitle("POST", "/admin/cash/open", { openingFloat: 5000 })).toBe("Ouverture de la caisse");
  });
});

// Le serveur refuse d'encaisser sans journée de caisse ouverte : sans réseau, on le dit tout de suite, pas à l'envoi.
describe("cashRefusal", () => {
  const closed = { date: "2026-12-10", day: null };
  const open = { date: "2026-12-10", day: { closedAt: null } };
  const give = (cash: typeof closed | typeof open | null, due = 5000) =>
    cashRefusal("/admin/repairs/1/status", { status: "returned" }, due, cash, "2026-12-10");

  it("refuse un encaissement quand la caisse n'est pas ouverte aujourd'hui", () => {
    expect(give(closed)).toBe("Ouvrez la journée de caisse d'abord");
    expect(give({ date: "2026-12-09", day: { closedAt: null } })).toBe("Ouvrez la journée de caisse d'abord");
    expect(cashRefusal("/admin/orders/4/pickup", {}, 0, closed, "2026-12-10")).toBe("Ouvrez la journée de caisse d'abord");
  });

  it("laisse passer avec la caisse ouverte, sans argent à prendre, ou sans rien de gardé sur la caisse", () => {
    expect(give(open)).toBeNull();
    expect(give(closed, 0)).toBeNull();
    expect(give(null)).toBeNull();
    expect(cashRefusal("/admin/repairs/1/status", { status: "ready" }, 5000, closed, "2026-12-10")).toBeNull();
  });
});
