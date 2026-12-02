import { createInterface } from "node:readline/promises";
import { deliver } from "../config/mail.js";
import { codeMail } from "../modules/auth/registrationMails.js";

// `npm run gmail:test` : envoyer un vrai email d'essai avec le même code que l'inscription, avant de toucher à la
// mise en ligne. Les valeurs sont demandées à chaque fois et ne sont écrites nulle part. Aucune base n'est touchée.

const ask = createInterface({ input: process.stdin, output: process.stdout });
// On colle souvent la ligne entière affichée par `gmail:token` : le nom de la variable est retiré.
const question = async (label: string) => (await ask.question(`${label} : `)).trim().replace(/^GMAIL_[A-Z_]+=/, "");

const config = {
  transport: "gmail" as const,
  clientId: await question("Client ID"),
  clientSecret: await question("Client secret"),
  refreshToken: await question("Refresh token"),
  from: await question("Adresse Gmail qui envoie"),
};
const to = await question("Adresse qui reçoit l'essai");
ask.close();

try {
  await deliver(config, codeMail(to, "123456"));
  console.log(`\nEnvoyé à ${to}. Regarde la boîte de réception, puis les indésirables. Le code 123456 est factice.`);
} catch {
  // La raison donnée par Google vient d'être écrite au-dessus (voir deploy/GMAIL.md, « En cas de panne »).
  process.exitCode = 1;
}
