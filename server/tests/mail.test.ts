import { describe, expect, it, vi } from "vitest";
import { envSchema } from "../src/config/env.js";
import { buildMime, deliver, type MailConfig } from "../src/config/mail.js";

const mail = { to: "client@outlook.fr", subject: "Votre code à DropZone", text: "Code : 123456" };
const gmail: MailConfig = {
  transport: "gmail",
  from: "boutique@gmail.com",
  clientId: "id",
  clientSecret: "secret",
  refreshToken: "refresh",
};
const unavailable = { statusCode: 503 };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("deliver", () => {
  it("répond 503 quand aucun envoi n'est réglé", async () => {
    const request = vi.fn<typeof fetch>();
    await expect(deliver({}, mail, request)).rejects.toMatchObject(unavailable);
    expect(request).not.toHaveBeenCalled();
  });

  it("répond 503 quand le réglage Gmail est incomplet", async () => {
    const request = vi.fn<typeof fetch>();
    await expect(deliver({ ...gmail, refreshToken: undefined }, mail, request)).rejects.toMatchObject(unavailable);
    expect(request).not.toHaveBeenCalled();
  });

  it("demande un jeton d'accès puis envoie le message à l'API Gmail", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(json({ access_token: "acces" })).mockResolvedValueOnce(json({ id: "1" }));
    await deliver(gmail, mail, request);

    const [tokenUrl, tokenInit] = request.mock.calls[0]!;
    expect(tokenUrl).toBe("https://oauth2.googleapis.com/token");
    expect(String(tokenInit?.body)).toContain("grant_type=refresh_token");

    const [sendUrl, sendInit] = request.mock.calls[1]!;
    expect(sendUrl).toBe("https://gmail.googleapis.com/gmail/v1/users/me/messages/send");
    expect(new Headers(sendInit?.headers).get("authorization")).toBe("Bearer acces");
    const { raw } = JSON.parse(String(sendInit?.body)) as { raw: string };
    expect(raw).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(Buffer.from(raw, "base64url").toString()).toContain("To: client@outlook.fr");
  });

  it.each([
    ["le jeton refusé", [json({ error: "invalid_grant" }, 400)]],
    ["l'envoi refusé", [json({ access_token: "acces" }), json({}, 403)]],
  ])("répond 503 pour %s", async (_cas, answers) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const request = vi.fn<typeof fetch>();
    for (const answer of answers) request.mockResolvedValueOnce(answer);
    await expect(deliver(gmail, mail, request)).rejects.toMatchObject(unavailable);
    log.mockRestore();
  });

  it("répond 503 quand le réseau ne répond pas", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const request = vi.fn<typeof fetch>().mockRejectedValue(new Error("réseau"));
    await expect(deliver(gmail, mail, request)).rejects.toMatchObject(unavailable);
    log.mockRestore();
  });

  it("en mode console, écrit le message dans le terminal sans rien envoyer", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const request = vi.fn<typeof fetch>();
    await deliver({ transport: "console" }, mail, request);
    expect(log.mock.calls.flat().join("\n")).toContain("123456");
    expect(request).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("buildMime", () => {
  it("encode le sujet et le texte accentués", () => {
    const mime = buildMime("boutique@gmail.com", mail);
    expect(mime).toContain(`Subject: =?UTF-8?B?${Buffer.from(mail.subject).toString("base64")}?=`);
    const body = mime.split("\r\n\r\n")[1]!;
    expect(Buffer.from(body, "base64").toString()).toBe(mail.text);
  });

  it("refuse un retour à la ligne dans une adresse (en-tête injecté)", () => {
    expect(() => buildMime("boutique@gmail.com", { ...mail, to: "a@b.dz\r\nBcc: autre@b.dz" })).toThrow();
  });
});

describe("variables d'environnement de l'envoi", () => {
  it("une variable vide (Docker) est lue comme absente", () => {
    const parsed = envSchema.parse({ DATABASE_URL: "x", JWT_SECRET: "x".repeat(32), MAIL_TRANSPORT: "", MAIL_FROM: "" });
    expect(parsed.MAIL_TRANSPORT).toBeUndefined();
    expect(parsed.MAIL_FROM).toBeUndefined();
  });
});
