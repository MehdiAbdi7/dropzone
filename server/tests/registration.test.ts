import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { sendMail, type Mail } from "../src/config/mail.js";
import { prisma } from "../src/config/db.js";
import { AppError } from "../src/utils/AppError.js";
import { PASSWORD, createUser, lastCode, newUser, registerAccount, resetDb } from "./helpers.js";

vi.mock("../src/config/mail.js", () => ({ sendMail: vi.fn() }));

const sent = vi.mocked(sendMail);
const mails = () => sent.mock.calls.map(([mail]) => mail as Mail);
const register = (body: object = newUser) => request(app).post("/auth/register").send(body);
const resend = (registrationId: string) => request(app).post("/auth/register/resend").send({ registrationId });
const verify = (registrationId: string, code: string) => request(app).post("/auth/register/verify").send({ registrationId, code });
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");
const accounts = () => prisma.user.count();

// Fait comme si les envois et l'inscription dataient d'avant : les limites se comptent sur ces dates.
async function age(seconds: number) {
  await prisma.$executeRaw`UPDATE email_sends SET sent_at = sent_at - make_interval(secs => ${seconds}::int)`;
}

async function started(body: object = newUser) {
  const response = await register(body).expect(202);
  return { id: response.body.data.registrationId as string, code: lastCode(mails()) };
}

beforeEach(async () => {
  await resetDb();
  sent.mockReset();
});

describe("POST /auth/register", () => {
  it("ne crée aucun compte et ne pose aucun cookie : il envoie un code", async () => {
    const response = await register();
    expect(response.status).toBe(202);
    expect(response.body.data).toEqual({ registrationId: expect.stringMatching(/^[0-9a-f-]{36}$/), resendIn: 60 });
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(await accounts()).toBe(0);
    expect(mails()).toHaveLength(1);
    expect(mails()[0]!.to).toBe("sara@mail.com");
    expect(lastCode(mails())).toMatch(/^\d{6}$/);
  });

  it("ne garde ni le code ni le mot de passe en clair", async () => {
    const { id, code } = await started();
    const row = await prisma.pendingRegistration.findUniqueOrThrow({ where: { id } });
    expect(row.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.codeHash).not.toContain(code);
    expect(row.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it("refuse des champs invalides sans envoyer d'email", async () => {
    const response = await register({ ...newUser, password: "court" });
    expect(response.status).toBe(400);
    expect(response.body.error.details.password).toBeDefined();
    expect(sent).not.toHaveBeenCalled();
  });

  it("répond pareil pour un email déjà pris, et prévient seulement son propriétaire", async () => {
    const free = await register({ ...newUser, email: "libre@mail.com" });
    await createUser("customer", "sara@mail.com");
    const taken = await register();
    expect(taken.status).toBe(free.status);
    expect(Object.keys(taken.body.data)).toEqual(Object.keys(free.body.data));
    expect(mails()[1]!.to).toBe("sara@mail.com");
    expect(mails()[1]!.text).toMatch(/déjà un compte/i);
    expect(mails()[1]!.text).not.toMatch(/\b\d{6}\b/);
    const id = taken.body.data.registrationId as string;
    const answer = await verify(id, "000000");
    expect(answer.status).toBe(400);
    expect(answer.body.error.message).toMatch(/Code incorrect ou expiré/);
    // Les mêmes limites que pour un email libre.
    expect((await register()).status).toBe(429);
    expect((await resend(id)).status).toBe(429);
    expect(await accounts()).toBe(1);
  });

  it("quand l'envoi échoue : 503, rien n'est gardé, on peut réessayer tout de suite", async () => {
    sent.mockRejectedValueOnce(new AppError(503, "Impossible d'envoyer l'email, réessayez dans un instant"));
    expect((await register()).status).toBe(503);
    expect(await prisma.pendingRegistration.count()).toBe(0);
    expect(await prisma.emailSend.count()).toBe(0);
    expect((await register()).status).toBe(202);
  });

  it("efface les inscriptions et les envois de plus de 24 heures", async () => {
    const { id } = await started();
    await prisma.$executeRaw`UPDATE pending_registrations SET created_at = created_at - interval '25 hours'`;
    await age(25 * 3600);
    await register({ ...newUser, email: "autre@mail.com" }).expect(202);
    expect(await prisma.pendingRegistration.findUnique({ where: { id } })).toBeNull();
    expect(await prisma.emailSend.count()).toBe(1);
  });
});

describe("POST /auth/register/verify", () => {
  it("le bon code crée le compte, connecte, et le code ne sert qu'une fois", async () => {
    const { id, code } = await started();
    const response = await verify(id, code);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ email: "sara@mail.com", role: "customer", phone: "0770112233" });
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|tokenVersion/);
    expect(response.headers["set-cookie"]?.[0]).toMatch(/^token=.+HttpOnly/);
    await request(app).post("/auth/login").send({ email: "sara@mail.com", password: newUser.password }).expect(200);
    expect((await verify(id, code)).status).toBe(400);
    expect(await accounts()).toBe(1);
  });

  it("refuse la connexion tant que le code n'est pas saisi", async () => {
    await started();
    await request(app).post("/auth/login").send({ email: "sara@mail.com", password: newUser.password }).expect(401);
  });

  it("refuse un code faux, une inscription inconnue et un code expiré avec le même message", async () => {
    const { id, code } = await started();
    const bad = await verify(id, wrong(code));
    const unknown = await verify("00000000-0000-4000-8000-000000000000", code);
    await prisma.pendingRegistration.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await verify(id, code);
    for (const response of [bad, unknown, expired]) {
      expect(response.status).toBe(400);
      expect(response.body.error.message).toBe(bad.body.error.message);
    }
    expect(await accounts()).toBe(0);
  });

  it("le code dure 10 minutes", async () => {
    const before = Date.now();
    const { id } = await started();
    const { expiresAt } = await prisma.pendingRegistration.findUniqueOrThrow({ where: { id } });
    expect(expiresAt.getTime() - before).toBeGreaterThan(9.9 * 60_000);
    expect(expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(10 * 60_000);
  });

  it("après 5 essais, même le bon code est refusé", async () => {
    const { id, code } = await started();
    for (let attempt = 0; attempt < 5; attempt++) await verify(id, wrong(code)).expect(400);
    expect((await verify(id, code)).status).toBe(400);
    expect(await accounts()).toBe(0);
  });

  it("des essais lancés en même temps ne dépassent pas la limite", async () => {
    const { id, code } = await started();
    await Promise.all(Array.from({ length: 12 }, () => verify(id, wrong(code))));
    expect((await prisma.pendingRegistration.findUniqueOrThrow({ where: { id } })).attempts).toBe(5);
  });

  it("le bon code envoyé deux fois en même temps ne crée qu'un compte", async () => {
    const { id, code } = await started();
    const responses = await Promise.all([verify(id, code), verify(id, code)]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 400]);
    expect(await accounts()).toBe(1);
  });

  it("refuse un code mal formé", async () => {
    const { id } = await started();
    expect((await verify(id, "12345")).status).toBe(400);
    expect((await verify("pas-un-uuid", "123456")).status).toBe(400);
  });

  it("chaque inscription garde son mot de passe : le code d'une autre ne marche pas", async () => {
    const mine = await started();
    await age(61);
    const stranger = await started({ ...newUser, password: "motdepassedunautre" });
    expect((await verify(stranger.id, mine.code === stranger.code ? wrong(stranger.code) : mine.code)).status).toBe(400);
    await verify(mine.id, mine.code).expect(201);
    await request(app).post("/auth/login").send({ email: "sara@mail.com", password: newUser.password }).expect(200);
    // Le compte créé, les autres inscriptions du même email ne valent plus rien.
    expect((await verify(stranger.id, stranger.code)).status).toBe(400);
    expect(await prisma.pendingRegistration.count()).toBe(0);
  });

  it("répond comme un code faux si le compte a été créé entre-temps par l'admin", async () => {
    const { id, code } = await started();
    await createUser("store_manager", "sara@mail.com");
    expect((await verify(id, code)).status).toBe(400);
    expect(await accounts()).toBe(1);
  });
});

describe("POST /auth/register/resend", () => {
  it("refuse avant 60 secondes en disant combien attendre", async () => {
    const { id } = await started();
    const response = await resend(id);
    expect(response.status).toBe(429);
    expect(response.body.error.message).toMatch(/Patientez \d+ secondes/);
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it("envoie un nouveau code qui annule l'ancien et remet les essais à zéro", async () => {
    const { id, code } = await started();
    for (let attempt = 0; attempt < 5; attempt++) await verify(id, wrong(code)).expect(400);
    await age(61);
    const response = await resend(id);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ resendIn: 60 });
    const next = lastCode(mails());
    if (next !== code) await verify(id, code).expect(400);
    await verify(id, next).expect(201);
  });

  it("refuse le 6e envoi dans l'heure au même email", async () => {
    const { id } = await started();
    for (let send = 2; send <= 5; send++) {
      await age(61);
      await resend(id).expect(200);
    }
    await age(61);
    const response = await resend(id);
    expect(response.status).toBe(429);
    expect(response.body.error.message).toMatch(/une heure/);
    expect(sent).toHaveBeenCalledTimes(5);
  });

  it("des renvois lancés en même temps n'envoient qu'un email", async () => {
    const { id } = await started();
    await age(61);
    const responses = await Promise.all([resend(id), resend(id), resend(id)]);
    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect(sent).toHaveBeenCalledTimes(2);
  });

  it("quand l'envoi échoue, l'ancien code reste valable", async () => {
    const { id, code } = await started();
    await age(61);
    sent.mockRejectedValueOnce(new AppError(503, "Impossible d'envoyer l'email, réessayez dans un instant"));
    expect((await resend(id)).status).toBe(503);
    await verify(id, code).expect(201);
  });

  it("dit de recommencer pour une inscription inconnue", async () => {
    const response = await resend("00000000-0000-4000-8000-000000000000");
    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/recommencez/);
    expect(sent).not.toHaveBeenCalled();
  });

  it("au-delà de 400 emails en 24 heures, le site n'en envoie plus", async () => {
    await prisma.emailSend.createMany({ data: Array.from({ length: 400 }, (_, i) => ({ email: `n${i}@mail.com` })) });
    expect((await register()).status).toBe(503);
    expect(sent).not.toHaveBeenCalled();
  });
});

describe("comptes existants", () => {
  it("se connectent comme avant, sans code", async () => {
    await createUser("customer", "ancien@mail.com");
    await request(app).post("/auth/login").send({ email: "ancien@mail.com", password: PASSWORD }).expect(200);
    expect(sent).not.toHaveBeenCalled();
  });

  it("un compte inscrit avec le parcours complet des tests fonctionne", async () => {
    const response = await registerAccount(mails);
    expect(response.status).toBe(201);
  });
});
