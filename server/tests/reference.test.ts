import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { matchesRepairNumber, numberFilters, readReference } from "../src/utils/reference.js";
import { resetDb } from "./helpers.js";

// Le numéro par date (06/12) : « 061226-01 » pour une commande, « R-061226-01 » pour une réparation.
beforeEach(resetDb);

const order = (dailyNumber: number, over: Record<string, unknown> = {}) =>
  prisma.order.create({
    data: { fullName: "Client", phone: "0550123456", type: "pickup", status: "reserved", pickupDate: new Date("2026-12-07"), pickupTime: "14:00", reservedUntil: new Date("2026-12-07T23:00:00Z"), reservationMode: "two_days", dailyNumber, businessDate: new Date("2026-12-06"), subtotal: 0, shippingFee: 0, total: 0, ...over },
    select: { number: true, reference: true },
  });

describe("la base écrit le numéro", () => {
  it("le jour puis le numéro du jour, sur deux chiffres au moins", async () => {
    expect((await order(1)).reference).toBe("061226-01");
    expect((await order(12)).reference).toBe("061226-12");
    expect((await order(100)).reference).toBe("061226-100");
  });
});

describe("relire un numéro saisi", () => {
  it("accepte le tiret, l'espace ou rien, et le r en minuscule", () => {
    for (const typed of ["061226-01", " 061226 01 ", "06122601"]) expect(readReference(typed)).toBe("061226-01");
    expect(readReference("r-061226-01")).toBe("R-061226-01");
    expect(readReference("1042")).toBeNull();
  });

  it("un numéro de réparation se retrouve avec ou sans son R, et l'ancien numéro aussi", () => {
    const repair = { number: 1001, reference: "R-061226-01" };
    for (const typed of ["R-061226-01", "06122601", "R-1001", "1001"]) expect(matchesRepairNumber(repair, typed)).toBe(true);
    expect(matchesRepairNumber(repair, "061226-02")).toBe(false);
  });

  it("un texte qui n'est pas un numéro ne donne aucune condition", () => {
    expect(numberFilters("Amine")).toEqual([]);
    expect(numberFilters("99999999999999")).toEqual([]);
  });
});

describe("le suivi public", () => {
  it("retrouve une commande par son nouveau numéro et son téléphone", async () => {
    await order(1);
    const found = await request(app).post("/orders/track").send({ number: "06122601", phone: "0550123456" });
    expect(found.status).toBe(200);
    expect(found.body.data.reference).toBe("061226-01");
    expect((await request(app).post("/orders/track").send({ number: "061226-01", phone: "0661000000" })).status).toBe(404);
  });

  it("refuse un texte qui n'est pas un numéro", async () => {
    expect((await request(app).post("/orders/track").send({ number: "abc", phone: "0550123456" })).status).toBe(400);
  });
});
