import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { PASSWORD, createUser, loginAs, resetDb } from "./helpers.js";

beforeEach(resetDb);

describe("Connexion", () => {
  it("donne le même message pour un email inconnu et un mauvais mot de passe", async () => {
    await createUser("customer", "amine@test.dz");
    const wrongPassword = await request(app)
      .post("/auth/login")
      .send({ email: "amine@test.dz", password: "pasbon123" });
    const unknownEmail = await request(app)
      .post("/auth/login")
      .send({ email: "inconnu@test.dz", password: PASSWORD });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it("répond 401 sur /auth/me sans cookie", async () => {
    const response = await request(app).get("/auth/me");
    expect(response.status).toBe(401);
  });

  it("renvoie le profil connecté, puis plus rien après la déconnexion", async () => {
    const { agent } = await loginAs("customer", "amine@test.dz");
    expect((await agent.get("/auth/me")).body.data.email).toBe("amine@test.dz");
    await agent.post("/auth/logout").expect(204);
    expect((await agent.get("/auth/me")).status).toBe(401);
  });
});

describe("PATCH /auth/me", () => {
  it("modifie le profil mais ignore le rôle et l'email", async () => {
    const { agent } = await loginAs("customer", "amine@test.dz");
    const response = await agent
      .patch("/auth/me")
      .send({ firstName: "Mehdi", addressWilaya: "Blida", role: "admin", email: "pirate@test.dz" });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      firstName: "Mehdi",
      addressWilaya: "Blida",
      role: "customer",
      email: "amine@test.dz",
    });
  });
});
