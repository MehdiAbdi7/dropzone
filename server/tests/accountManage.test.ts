import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { PASSWORD, resetDb } from "./helpers.js";
import { createUser, loginAs } from "./helpers.js";

// Le Gérant gère les comptes du personnel (24/12) : il corrige leur nom, leur email et leur téléphone, et les supprime.
beforeEach(resetDb);

const canLogin = async (email: string) => (await request(app).post("/auth/login").send({ email, password: PASSWORD })).status === 200;
const boss = () => loginAs("admin", "boss@test.dz");

describe("PATCH /admin/accounts/:id : les informations", () => {
  it("change le nom, l'email (en minuscules) et le téléphone", async () => {
    const { agent } = await boss();
    const staff = await createUser("store_manager", "magasin@test.dz");
    const response = await agent.patch(`/admin/accounts/${staff.id}`).send({ firstName: "Sami", lastName: "", email: "Sami@Mail.com", phone: "0770112233" });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ firstName: "Sami", lastName: "", email: "sami@mail.com", phone: "0770112233" });
    expect(await canLogin("sami@mail.com")).toBe(true);
    expect(await canLogin("magasin@test.dz")).toBe(false);
  });

  it("accepte un téléphone vide, et un nom vide devient le nom du rôle", async () => {
    const { agent } = await boss();
    const staff = await createUser("store_manager", "magasin@test.dz");
    const response = await agent.patch(`/admin/accounts/${staff.id}`).send({ firstName: "", lastName: "", phone: "" });
    expect(response.body.data).toMatchObject({ firstName: "Responsable magasin", phone: "" });
  });

  it("refuse un email déjà pris", async () => {
    const { agent } = await boss();
    const staff = await createUser("store_manager", "magasin@test.dz");
    const response = await agent.patch(`/admin/accounts/${staff.id}`).send({ email: "boss@test.dz" });
    expect(response.status).toBe(409);
  });

  it("ne touche pas aux informations d'un autre administrateur", async () => {
    const { agent } = await boss();
    const other = await createUser("admin", "autre@test.dz");
    const response = await agent.patch(`/admin/accounts/${other.id}`).send({ email: "pris@test.dz" });
    expect(response.status).toBe(409);
    expect(await canLogin("autre@test.dz")).toBe(true);
  });
});

describe("DELETE /admin/accounts/:id", () => {
  it("le compte disparaît, ne se connecte plus, et son email redevient libre", async () => {
    const { agent } = await boss();
    const { agent: staffAgent, user } = await loginAs("store_manager", "magasin@test.dz");
    await agent.delete(`/admin/accounts/${user.id}`).expect(200);
    const list = await agent.get("/admin/accounts").expect(200);
    expect(list.body.data.map((account: { id: number }) => account.id)).not.toContain(user.id);
    expect(await canLogin("magasin@test.dz")).toBe(false);
    expect((await staffAgent.get("/auth/me")).status).toBe(401);
    await agent.post("/admin/accounts").send({ email: "magasin@test.dz", role: "store_manager", password: "motdepasse123" }).expect(201);
  });

  it("garde son nom pour l'historique, sans email ni téléphone", async () => {
    const { agent } = await boss();
    const staff = await createUser("technician", "tech@test.dz");
    await agent.delete(`/admin/accounts/${staff.id}`).expect(200);
    const kept = await prisma.user.findUniqueOrThrow({ where: { id: staff.id } });
    expect(kept.firstName).toBe(staff.firstName);
    expect(kept.email).not.toBe("tech@test.dz");
    expect(kept.phone).toBe("");
  });

  it("un compte supprimé ne revient pas : ni réactivation, ni mot de passe, ni seconde suppression", async () => {
    const { agent } = await boss();
    const staff = await createUser("store_manager", "magasin@test.dz");
    await agent.delete(`/admin/accounts/${staff.id}`).expect(200);
    await agent.patch(`/admin/accounts/${staff.id}`).send({ disabled: false }).expect(404);
    await agent.post(`/admin/accounts/${staff.id}/password`).send({ newPassword: "unautremotdepasse" }).expect(404);
    await agent.delete(`/admin/accounts/${staff.id}`).expect(404);
  });

  it("on ne supprime ni son propre compte, ni un client", async () => {
    const { agent, user } = await boss();
    const client = await createUser("customer", "client@test.dz");
    await agent.delete(`/admin/accounts/${user.id}`).expect(409);
    await agent.delete(`/admin/accounts/${client.id}`).expect(404);
  });

  it("est réservé à l'administrateur", async () => {
    const staff = await createUser("technician", "tech@test.dz");
    const { agent } = await loginAs("store_manager", "magasin@test.dz");
    await agent.delete(`/admin/accounts/${staff.id}`).expect(403);
  });
});
