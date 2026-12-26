import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// « Fourni avec » (26/12) : coché sur la variante, montré sur la fiche publique, suivi quand une valeur est renommée.
beforeEach(async () => {
  await resetDb();
  await createCatalog();
  await prisma.productVariant.update({ where: { reference: "IP-NEW-256" }, data: { included: ["Câble USB-C", "Notice"] } });
});

const included = async () => {
  const page = await request(app).get("/products/iphone-15-pro-max");
  return page.body.data.variants.find((v: { reference: string }) => v.reference === "IP-NEW-256").included;
};

describe("« Fourni avec »", () => {
  it("est montré sur la fiche publique", async () => {
    expect(await included()).toEqual(["Câble USB-C", "Notice"]);
  });

  it("suit une valeur renommée dans la page Listes", async () => {
    const { agent } = await loginAs("admin");
    const list = await agent
      .post("/admin/choice-lists")
      .send({ name: "Fourni avec (téléphone)", kinds: ["phone"], multiple: true })
      .expect(201);
    const value = await agent.post("/admin/choices").send({ listId: list.body.data.id, label: "Câble USB-C" }).expect(201);
    await agent.patch(`/admin/choices/${value.body.data.id}`).send({ label: "Câble USB-C vers USB-C" }).expect(200);
    expect(await included()).toEqual(["Câble USB-C vers USB-C", "Notice"]);
  });
});
