import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { sendMail, type Mail } from "../src/config/mail.js";
import { prisma } from "../src/config/db.js";
import { AppError } from "../src/utils/AppError.js";
import { PASSWORD, createUser, lastCode, resetDb } from "./helpers.js";

vi.mock("../src/config/mail.js", () => ({ sendMail: vi.fn() }));

const sent = vi.mocked(sendMail);
const mails = () => sent.mock.calls.map(([mail]) => mail as Mail);
const EMAIL = "admin@test.dz";
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

// Les autres tests coupent le code (tests/setup.ts) pour se connecter en un geste : ici il est allumé.
beforeEach(async () => {
  env.ADMIN_EMAIL_CODE = "on";
  await resetDb();
  sent.mockReset();
});
afterAll(() => {
  env.ADMIN_EMAIL_CODE = "off";
});

const login = (agent: ReturnType<typeof request.agent>, email = EMAIL, password = PASSWORD) =>
  agent.post("/auth/login").send({ email, password });
const verify = (agent: ReturnType<typeof request.agent>, loginId: string, code: string) =>
  agent.post("/auth/login/verify").send({ loginId, code });

// Fait comme si les envois dataient d'avant : les limites se comptent sur ces dates.
const age = (seconds: number) => prisma.$executeRaw`UPDATE email_sends SET sent_at = sent_at - make_interval(secs => ${seconds}::int)`;

async function asked() {
  await createUser("admin", EMAIL);
  const agent = request.agent(app);
  const response = await login(agent).expect(202);
  return { agent, id: response.body.data.loginId as string, code: lastCode(mails()), response };
}

describe("La connexion de l'admin demande un code envoyé par email", () => {
  it("le bon mot de passe ne connecte pas : un code part vers l'adresse de l'admin", async () => {
    const { agent, response } = await asked();
    expect(response.body.data).toEqual({ loginId: expect.stringMatching(/^[0-9a-f-]{36}$/), email: EMAIL, resendIn: 60 });
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(mails()).toHaveLength(1);
    expect(mails()[0].to).toBe(EMAIL);
    expect((await agent.get("/auth/me")).status).toBe(401);
  });

  it("le bon code connecte, une seule fois", async () => {
    const { agent, id, code } = await asked();
    const response = await verify(agent, id, code).expect(200);
    expect(response.body.data).toMatchObject({ email: EMAIL, role: "admin" });
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.body.data).not.toHaveProperty("tokenVersion");
    await agent.get("/auth/me").expect(200);
    await verify(request.agent(app), id, code).expect(400);
  });

  it("cinq mauvais codes bloquent la demande, même avec le bon ensuite", async () => {
    const { agent, id, code } = await asked();
    for (let i = 0; i < 5; i++) await verify(agent, id, wrong(code)).expect(400);
    await verify(agent, id, code).expect(400);
  });

  it("un code expiré est refusé", async () => {
    const { agent, id, code } = await asked();
    await prisma.adminLoginCode.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await verify(agent, id, code).expect(400);
  });

  it("un compte désactivé ou dont le mot de passe a changé entre-temps n'est pas connecté", async () => {
    const { agent, id, code } = await asked();
    await prisma.user.update({ where: { email: EMAIL }, data: { tokenVersion: { increment: 1 } } });
    await verify(agent, id, code).expect(400);
  });

  it("un mauvais mot de passe n'envoie aucun email", async () => {
    await createUser("admin", EMAIL);
    await login(request.agent(app), EMAIL, "pasbon1234").expect(401);
    expect(mails()).toHaveLength(0);
  });

  it("renvoyer : pas avant 60 secondes, puis un nouveau code qui remplace l'ancien", async () => {
    const { agent, id, code } = await asked();
    const resend = () => agent.post("/auth/login/resend").send({ loginId: id });
    await resend().expect(429);
    await age(61);
    await resend().expect(200);
    const next = lastCode(mails());
    if (next !== code) await verify(agent, id, code).expect(400);
    await verify(agent, id, next).expect(200);
  });

  it("si l'email ne part pas, personne n'est connecté", async () => {
    await createUser("admin", EMAIL);
    sent.mockRejectedValueOnce(new AppError(503, "Impossible d'envoyer l'email, réessayez dans un instant"));
    const response = await login(request.agent(app)).expect(503);
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("les autres rôles se connectent sans code", async () => {
    for (const role of ["customer", "seller", "order_manager", "technician"] as const) {
      const user = await createUser(role);
      await login(request.agent(app), user.email).expect(200);
    }
    expect(mails()).toHaveLength(0);
  });

  it("l'interrupteur de secours coupe le code", async () => {
    env.ADMIN_EMAIL_CODE = "off";
    await createUser("admin", EMAIL);
    await login(request.agent(app)).expect(200);
    expect(mails()).toHaveLength(0);
  });
});
