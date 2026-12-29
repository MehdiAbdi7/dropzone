import { AppError } from "../utils/AppError.js";
import { env } from "./env.js";

// L'envoi des emails (02/12). Render gratuit bloque les ports SMTP : on passe par l'API Gmail, en HTTPS.
// Tout le reste de l'application ne connaît que `sendMail` : changer de service ne touche que ce fichier.

export type Mail = { to: string; subject: string; text: string; html?: string };

export type MailConfig = {
  transport?: "gmail" | "console";
  from?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
};

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
// Sans délai maximum, un service qui ne répond pas laisserait le client attendre devant son formulaire.
const TIMEOUT_MS = 10_000;

const unavailable = () => new AppError(503, "Impossible d'envoyer l'email, réessayez dans un instant");

const base64 = (text: string) => Buffer.from(text, "utf8").toString("base64");

// Un email est un texte : des en-têtes (To, Subject…), une ligne vide, puis le contenu. Le sujet et le contenu
// sont en base64 pour que les accents arrivent intacts.
export function buildMime(from: string, mail: Mail): string {
  // Un retour à la ligne dans une adresse ajouterait un en-tête (par exemple un destinataire caché).
  if (/[\r\n]/.test(from + mail.to)) {
    throw new Error("Adresse email invalide");
  }
  const headers = [`From: DropZone <${from}>`, `To: ${mail.to}`, `Subject: =?UTF-8?B?${base64(mail.subject)}?=`, "MIME-Version: 1.0"];
  // Les lignes d'un email sont limitées : le base64 est coupé tous les 76 caractères.
  const part = (type: string, content: string) => [`Content-Type: ${type}; charset="UTF-8"`, "Content-Transfer-Encoding: base64", "", base64(content).replace(/.{76}/g, "$&\r\n")];
  if (!mail.html) {
    return [...headers, ...part("text/plain", mail.text)].join("\r\n");
  }
  // Les deux versions : la messagerie montre le HTML (avec son bouton) quand elle sait, le texte sinon. La frontière ne peut pas se trouver
  // dans du base64, qui n'a pas de « _ ».
  const boundary = "dropzone_part";
  return [
    ...headers,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    ...part("text/plain", mail.text),
    `--${boundary}`,
    ...part("text/html", mail.html),
    `--${boundary}--`,
  ].join("\r\n");
}

// Gmail demande deux appels : le jeton longue durée (refresh token) s'échange contre un jeton d'accès valable une
// heure, qui sert à envoyer. Les inscriptions sont rares : on en redemande un à chaque envoi, sans cache à gérer.
async function sendWithGmail(config: Required<Omit<MailConfig, "transport">>, mail: Mail, request: typeof fetch) {
  const tokenResponse = await request(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!tokenResponse.ok) {
    // La réponse de Google dit pourquoi (souvent `invalid_grant` : jeton à refaire). Elle ne contient aucun secret.
    throw new Error(`jeton Gmail refusé (${tokenResponse.status}) ${await tokenResponse.text()}`);
  }
  const { access_token: accessToken } = (await tokenResponse.json()) as { access_token: string };
  const sendResponse = await request(SEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: Buffer.from(buildMime(config.from, mail)).toString("base64url") }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!sendResponse.ok) {
    throw new Error(`envoi Gmail refusé (${sendResponse.status}) ${await sendResponse.text()}`);
  }
}

export async function deliver(config: MailConfig, mail: Mail, request: typeof fetch = fetch): Promise<void> {
  if (config.transport === "console") {
    console.log(`--- Email pour ${mail.to} : ${mail.subject} ---\n${mail.text}\n---`);
    return;
  }
  const { transport, from, clientId, clientSecret, refreshToken } = config;
  if (transport !== "gmail" || !from || !clientId || !clientSecret || !refreshToken) {
    console.error("Envoi d'email non réglé (MAIL_TRANSPORT et variables GMAIL_*)");
    throw unavailable();
  }
  try {
    await sendWithGmail({ from, clientId, clientSecret, refreshToken }, mail, request);
  } catch (error) {
    // Le détail reste dans les journaux du serveur : le client voit seulement qu'il peut réessayer.
    console.error("Email non envoyé :", error instanceof Error ? error.message : error);
    throw unavailable();
  }
}

export function sendMail(mail: Mail): Promise<void> {
  return deliver(
    {
      transport: env.MAIL_TRANSPORT,
      from: env.MAIL_FROM,
      clientId: env.GMAIL_CLIENT_ID,
      clientSecret: env.GMAIL_CLIENT_SECRET,
      refreshToken: env.GMAIL_REFRESH_TOKEN,
    },
    mail,
  );
}
