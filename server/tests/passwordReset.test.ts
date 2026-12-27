import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { sendMail, type Mail } from "../src/config/mail.js";
import { prisma } from "../src/config/db.js";
import type { Role } from "../src/generated/prisma/client.js";
import { AppError } from "../src/utils/AppError.js";
import { PASSWORD, createUser, lastCode, loginAs, newUser, resetDb } from "./helpers.js";

vi.mock("../src/config/mail.js", () => ({ sendMail: vi.fn() }));

const sent = vi.mocked(sendMail);
const mails = () => sent.mock.calls.map(([mail]) => mail as Mail);
const EMAIL = "client@test.dz";
const NEXT = "nouveaumotdepasse";

const forgot = (email = EMAIL) => request(app).post("/auth/password/forgot").send({ email });
const resend = (resetId: string) => request(app).post("/auth/password/forgot/resend").send({ resetId });
const reset = (resetId: string, code: string, newPassword = NEXT) =>
  request(app).post("/auth/password/reset").send({ resetId, code, newPassword });
const canLogin = async (password: string, email = EMAIL) =>
  (await request(app).post("/auth/login").send({ email, password })).status === 200;
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

// Fait comme si les envois dataient d'avant : les limites se comptent sur ces dates.
async function age(seconds: number) {
  await prisma.$executeRaw`UPDATE email_sends SET sent_at = sent_at - make_interval(secs => ${seconds}::int)`;
}

async function asked(email = EMAIL) {
  const response = await forgot(email).expect(202);
  return { id: response.body.data.resetId as string, code: lastCode(mails()) };
}

beforeEach(async () => {
  await resetDb();
  sent.mockReset();
});

describe("POST /auth/password/forgot", () => {
  it("envoie un code, sans rien changer au compte", async () => {
    await createUser("customer", EMAIL);
    const response = await forgot("Client@Test.dz");
    expect(response.status).toBe(202);
    expect(response.body.data).toEqual({ resetId: expect.stringMatching(/^[0-9a-f-]{36}$/), resendIn: 60 });
    expect(mails()[0]!.to).toBe(EMAIL);
    expect(lastCode(mails())).toMatch(/^\d{6}$/);
    expect(await canLogin(PASSWORD)).toBe(true);
    const row = await prisma.passwordReset.findUniqueOrThrow({ where: { id: response.body.data.resetId } });
    expect(row.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.expiresAt.getTime() - Date.now()).toBeGreaterThan(9.9 * 60_000);
  });

  // Décision du 02/12 : on dit tout de suite qu'une adresse n'a pas de compte client, et aucun email ne part vers elle.
  // Le personnel et les comptes désactivés reçoivent EXACTEMENT la même réponse : rien ne désigne un compte du magasin.
  it.each<[string, Role | null, boolean]>([
    ["une adresse inconnue", null, false],
    ["un administrateur", "admin", false],
    ["un vendeur", "store_manager", false],
    ["un responsable de commande", "order_manager", false],
    ["un technicien", "technician", false],
    ["un client désactivé", "customer", true],
  ])("dit qu'aucun compte client n'est lié à l'email pour %s, sans rien envoyer", async (_cas, role, disabled) => {
    if (role) {
      const user = await createUser(role, EMAIL);
      await prisma.user.update({ where: { id: user.id }, data: { disabled } });
    }
    const response = await forgot();
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { message: "Aucun compte client n'est lié à cet email sur notre site." } });
    expect(sent).not.toHaveBeenCalled();
    expect(await prisma.passwordReset.count()).toBe(0);
    expect(await prisma.emailSend.count()).toBe(0);
  });

  it("partage ses limites d'envoi avec l'inscription", async () => {
    await createUser("customer", "sara@mail.com");
    await request(app).post("/auth/register").send(newUser).expect(202);
    expect((await forgot("sara@mail.com")).status).toBe(429);
  });

  it("quand l'envoi échoue : 503, rien n'est gardé", async () => {
    await createUser("customer", EMAIL);
    sent.mockRejectedValueOnce(new AppError(503, "Impossible d'envoyer l'email, réessayez dans un instant"));
    expect((await forgot()).status).toBe(503);
    expect(await prisma.passwordReset.count()).toBe(0);
    expect((await forgot()).status).toBe(202);
  });

  it("refuse un email invalide", async () => {
    expect((await forgot("pas-un-email")).status).toBe(400);
    expect(sent).not.toHaveBeenCalled();
  });

  it("efface les demandes de plus de 24 heures", async () => {
    await createUser("customer", EMAIL);
    await createUser("customer", "autre@test.dz");
    const { id } = await asked();
    await prisma.$executeRaw`UPDATE password_resets SET created_at = created_at - interval '25 hours'`;
    await forgot("autre@test.dz").expect(202);
    expect(await prisma.passwordReset.findUnique({ where: { id } })).toBeNull();
  });
});

describe("POST /auth/password/reset", () => {
  it("change le mot de passe d'un client et le connecte", async () => {
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    const response = await reset(id, code);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ email: EMAIL, role: "customer" });
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|tokenVersion/);
    const cookie = response.headers["set-cookie"]![0]!;
    expect(cookie).toMatch(/^token=.+HttpOnly/);
    expect((await request(app).get("/auth/me").set("Cookie", cookie)).status).toBe(200);
    expect(await canLogin(NEXT)).toBe(true);
    expect(await canLogin(PASSWORD)).toBe(false);
  });

  it("coupe les sessions ouvertes et prévient par email", async () => {
    const { agent } = await loginAs("customer", EMAIL);
    const { id, code } = await asked();
    await reset(id, code).expect(200);
    expect((await agent.get("/auth/me")).status).toBe(401);
    expect(mails().at(-1)!.subject).toMatch(/mot de passe a changé/i);
    expect(mails().at(-1)!.text).not.toContain(NEXT);
  });

  it("le changement reste fait si l'email de confirmation ne part pas", async () => {
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    sent.mockRejectedValueOnce(new AppError(503, "Impossible d'envoyer l'email, réessayez dans un instant"));
    await reset(id, code).expect(200);
    expect(await canLogin(NEXT)).toBe(true);
  });

  it("refuse un code faux, rejoué, expiré ou une demande inconnue avec le même message", async () => {
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    const bad = await reset(id, wrong(code));
    const unknown = await reset("00000000-0000-4000-8000-000000000000", code);
    await reset(id, code).expect(200);
    const replayed = await reset(id, code, "encoreunautre");
    await age(61);
    const second = await asked();
    await prisma.passwordReset.update({ where: { id: second.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await reset(second.id, second.code, "encoreunautre");
    for (const response of [bad, unknown, replayed, expired]) {
      expect(response.status).toBe(400);
      expect(response.body.error.message).toBe(bad.body.error.message);
    }
    expect(await canLogin(NEXT)).toBe(true);
  });

  it("après 5 essais, même le bon code est refusé, y compris avec des essais simultanés", async () => {
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    await Promise.all(Array.from({ length: 12 }, () => reset(id, wrong(code))));
    expect((await prisma.passwordReset.findUniqueOrThrow({ where: { id } })).attempts).toBe(5);
    expect((await reset(id, code)).status).toBe(400);
    expect(await canLogin(PASSWORD)).toBe(true);
  });

  it("le bon code envoyé deux fois en même temps ne change qu'une fois", async () => {
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    const responses = await Promise.all([reset(id, code), reset(id, code)]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL }, omit: { tokenVersion: false } });
    expect(user.tokenVersion).toBe(1);
  });

  it("un mot de passe refusé ne consomme pas d'essai", async () => {
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    expect((await reset(id, code, "court")).status).toBe(400);
    expect((await reset(id, code, "x".repeat(73))).status).toBe(400);
    expect((await prisma.passwordReset.findUniqueOrThrow({ where: { id } })).attempts).toBe(0);
  });

  it.each([{ disabled: true }, { role: "store_manager" as const }, { role: "admin" as const }])("revérifie le droit au moment de changer : %o", async (change) => {
    const user = await createUser("customer", EMAIL);
    const { id, code } = await asked();
    await prisma.user.update({ where: { id: user.id }, data: change });
    expect((await reset(id, code)).status).toBe(400);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, omit: { tokenVersion: false } });
    expect(after.tokenVersion).toBe(0);
  });

  it("n'accepte pas l'identifiant d'une inscription, ni l'inverse", async () => {
    const started = await request(app).post("/auth/register").send(newUser).expect(202);
    const signupCode = lastCode(mails());
    expect((await reset(started.body.data.registrationId, signupCode)).status).toBe(400);
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    const verify = await request(app).post("/auth/register/verify").send({ registrationId: id, code });
    expect(verify.status).toBe(400);
  });
});

describe("POST /auth/password/forgot/resend", () => {
  it("n'envoie plus rien si le compte a été désactivé entre-temps", async () => {
    const user = await createUser("customer", EMAIL);
    const { id } = await asked();
    await age(61);
    await prisma.user.update({ where: { id: user.id }, data: { disabled: true } });
    expect((await resend(id)).status).toBe(404);
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it("envoie un nouveau code qui annule l'ancien", async () => {
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    expect((await resend(id)).status).toBe(429);
    await age(61);
    const response = await resend(id);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ resendIn: 60 });
    const next = lastCode(mails());
    if (next !== code) await reset(id, code).expect(400);
    await reset(id, next).expect(200);
  });

  it("quand l'envoi échoue, l'ancien code reste valable", async () => {
    await createUser("customer", EMAIL);
    const { id, code } = await asked();
    await age(61);
    sent.mockRejectedValueOnce(new AppError(503, "Impossible d'envoyer l'email, réessayez dans un instant"));
    expect((await resend(id)).status).toBe(503);
    await reset(id, code).expect(200);
  });

  it("dit de recommencer pour une demande inconnue", async () => {
    const response = await resend("00000000-0000-4000-8000-000000000000");
    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/recommencez/);
  });
});
