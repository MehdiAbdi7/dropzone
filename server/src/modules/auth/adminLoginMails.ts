import type { Mail } from "../../config/mail.js";
import { CODE_TTL_MINUTES } from "./emailCode.js";

// L'email de la connexion administrateur (12/12). Il prévient aussi : recevoir un code sans l'avoir demandé veut dire
// que quelqu'un connaît le mot de passe.
export function adminCodeMail(to: string, code: string): Mail {
  return {
    to,
    subject: `${code} est votre code DropZone`,
    text: [
      "Bonjour,",
      "",
      `Votre code pour vous connecter au back-office DropZone : ${code}`,
      "",
      `Il est valable ${CODE_TTL_MINUTES} minutes et ne sert qu'une fois. Ne le donnez à personne.`,
      "",
      "Ce n'est pas vous qui vous connectez ? Quelqu'un connaît le mot de passe administrateur : changez-le tout de suite.",
    ].join("\n"),
  };
}
