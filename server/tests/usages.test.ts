import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { loginAs, resetDb } from "./helpers.js";

beforeEach(resetDb);

describe("la liste « Usage » des PC", () => {
  it("sert ses explications au public, et un renommage suit sur les PC qui portent l'usage", async () => {
    const { agent } = await loginAs("admin");
    // La liste elle-même vient de la migration.
    const gaming = await agent.post("/admin/choices").send({ group: "usage", label: "Gaming", description: "Pour qui : les joueurs" }).expect(201);
    const category = await prisma.category.create({ data: { name: "PC portables", slug: "pc-portables", kind: "laptop" } });
    const product = await prisma.product.create({ data: { name: "PC essai", slug: "pc-essai", description: "", categoryId: category.id, specs: { Usage: "Gaming : haut de gamme · Développement" } } });

    expect((await request(app).get("/usages").expect(200)).body.data).toEqual([{ label: "Gaming", description: "Pour qui : les joueurs" }]);

    await agent.patch(`/admin/choices/${gaming.body.data.id}`).send({ label: "Jeux", description: "" }).expect(200);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).specs).toEqual({ Usage: "Jeux : haut de gamme · Développement" });
    expect((await request(app).get("/usages").expect(200)).body.data).toEqual([{ label: "Jeux", description: null }]);
  });
});
