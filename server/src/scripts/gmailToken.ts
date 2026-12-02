import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createInterface } from "node:readline/promises";

// `npm run gmail:token` : obtenir une fois le jeton longue durée (refresh token) du compte Gmail qui enverra les
// codes. Mode d'emploi dans deploy/GMAIL.md. Le script tourne sur le PC, ne lit aucun .env et n'écrit aucun fichier.

const ask = createInterface({ input: process.stdin, output: process.stdout });
const clientId = (await ask.question("Client ID : ")).trim();
const clientSecret = (await ask.question("Client secret : ")).trim();
ask.close();
if (!clientId || !clientSecret) {
  console.error("Il faut les deux valeurs.");
  process.exit(1);
}

// `state` : la réponse doit venir de la demande faite ici. PKCE (`verifier`) : un code intercepté ne sert à rien
// sans la valeur gardée par ce script.
const state = randomBytes(16).toString("hex");
const verifier = randomBytes(32).toString("base64url");

const server = createServer();
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const redirectUri = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
url.search = new URLSearchParams({
  client_id: clientId,
  redirect_uri: redirectUri,
  response_type: "code",
  // L'envoi seul : cette permission ne permet de lire aucun email.
  scope: "https://www.googleapis.com/auth/gmail.send",
  // `offline` et `consent` : Google donne le jeton longue durée.
  access_type: "offline",
  prompt: "consent",
  state,
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  code_challenge_method: "S256",
}).toString();

console.log(`\nOuvre cette adresse dans ton navigateur, avec le compte Gmail qui enverra les codes :\n\n${url}\n`);

const code = await new Promise<string>((resolve, reject) => {
  server.on("request", (req, res) => {
    const answer = new URL(req.url ?? "/", redirectUri).searchParams;
    if (answer.get("state") !== state) {
      res.writeHead(404).end();
      return;
    }
    const received = answer.get("code");
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(received ? "C'est bon, retourne dans le terminal." : "Autorisation refusée.");
    if (received) resolve(received);
    else reject(new Error(`Autorisation refusée : ${answer.get("error")}`));
  });
});
server.close();

const response = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  body: new URLSearchParams({
    grant_type: "authorization_code",
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  }),
});
const body = (await response.json()) as { refresh_token?: string; error?: string; error_description?: string };
if (!body.refresh_token) {
  console.error("Pas de jeton :", body.error, body.error_description);
  process.exit(1);
}
console.log(`\nGMAIL_REFRESH_TOKEN=${body.refresh_token}\n\nCopie cette ligne dans Render. Ne la montre à personne et ne la commite jamais.`);
