import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { PASSWORD, createCatalog, createUser, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// Ce que le client règle lui-même sur son compte (02/12) : son thème, et la suppression du compte.
beforeEach(resetDb);

describe("PATCH /auth/me : le thème", () => {
  it("est vide au départ, se garde sur le compte et revient à la connexion", async () => {
    const { agent, user } = await loginAs("customer", "client@test.dz");
    expect((await agent.get("/auth/me")).body.data.theme).toBeNull();
    const response = await agent.patch("/auth/me").send({ theme: "light" });
    expect(response.status).toBe(200);
    expect(response.body.data.theme).toBe("light");
    const login = await request(app).post("/auth/login").send({ email: user.email, password: PASSWORD });
    expect(login.body.data.theme).toBe("light");
  });

  it("vaut aussi pour le personnel", async () => {
    const { agent } = await loginAs("seller", "vendeur@test.dz");
    expect((await agent.patch("/auth/me").send({ theme: "dark" })).body.data.theme).toBe("dark");
  });

  it("refuse une autre valeur", async () => {
    const { agent } = await loginAs("customer", "client@test.dz");
    expect((await agent.patch("/auth/me").send({ theme: "rose" })).status).toBe(400);
  });
});

describe("DELETE /auth/me", () => {
  const remove = (agent: ReturnType<typeof request.agent>, password = PASSWORD) => agent.delete("/auth/me").send({ password });

  it("efface le compte, déconnecte, et libère l'email", async () => {
    const { agent, user } = await loginAs("customer", "client@test.dz");
    const response = await remove(agent);
    expect(response.status).toBe(204);
    expect(response.headers["set-cookie"]?.[0]).toMatch(/^token=;/);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect((await agent.get("/auth/me")).status).toBe(401);
    await createUser("customer", "client@test.dz");
  });

  it("garde ses commandes avec ce qui a été saisi, sans le compte", async () => {
    const { phone } = await createCatalog().then(() => ({ phone: "0555123456" }));
    const { agent } = await loginAs("customer", "client@test.dz");
    const reference = (await prisma.productVariant.findFirstOrThrow({ where: { stock: { gt: 0 }, product: { status: "published" } } })).reference;
    const ordered = await previewThenOrder([{ reference, quantity: 1 }], {}, agent);
    expect(ordered.status).toBe(201);
    await remove(agent).expect(204);
    const order = await prisma.order.findFirstOrThrow();
    expect(order.userId).toBeNull();
    expect(order.fullName).toBe("Amine Test");
    expect(order.phone).toBe(phone);
  });

  it("disparaît de la page Clients du back-office", async () => {
    const client = await loginAs("customer", "client@test.dz");
    const admin = await loginAs("admin", "boss@test.dz");
    expect(JSON.stringify((await admin.agent.get("/admin/customers")).body)).toContain("client@test.dz");
    await remove(client.agent).expect(204);
    expect(JSON.stringify((await admin.agent.get("/admin/customers")).body)).not.toContain("client@test.dz");
  });

  it("efface aussi les demandes en attente de cet email", async () => {
    const { agent } = await loginAs("customer", "client@test.dz");
    await prisma.passwordReset.create({
      data: { id: "00000000-0000-4000-8000-000000000001", email: "client@test.dz", codeHash: null, expiresAt: new Date() },
    });
    await remove(agent).expect(204);
    expect(await prisma.passwordReset.count()).toBe(0);
  });

  it("refuse un mauvais mot de passe : rien n'est effacé", async () => {
    const { agent, user } = await loginAs("customer", "client@test.dz");
    const response = await remove(agent, "pasbon1234");
    expect(response.status).toBe(400);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    await agent.get("/auth/me").expect(200);
  });

  it("refuse sans mot de passe et sans connexion", async () => {
    const { agent } = await loginAs("customer", "client@test.dz");
    expect((await agent.delete("/auth/me").send({})).status).toBe(400);
    expect((await request(app).delete("/auth/me").send({ password: PASSWORD })).status).toBe(401);
  });

  it.each(["admin", "seller", "order_manager", "technician"] as const)("est refusé à un compte %s", async (role) => {
    const { agent, user } = await loginAs(role, "employe@test.dz");
    expect((await remove(agent)).status).toBe(403);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
  });
});
