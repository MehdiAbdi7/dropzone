import type { Mail } from "../../config/mail.js";
import { env } from "../../config/env.js";
import { CODE_TTL_MINUTES } from "./emailCode.js";

// L'adresse de la boutique : la première origine autorisée par l'API est celle du site.
export const siteUrl = () => env.CORS_ORIGINS.split(",")[0]!.trim().replace(/\/$/, "");

// Le prénom n'est PAS repris dans les emails : n'importe qui peut remplir le formulaire avec l'adresse d'un autre,
// et ferait partir un texte de son choix depuis l'adresse de la boutique.
export function codeMail(to: string, code: string): Mail {
  return {
    to,
    subject: `${code} est votre code DropZone`,
    text: [
      "Bonjour,",
      "",
      `Votre code pour créer votre compte DropZone : ${code}`,
      "",
      `Il est valable ${CODE_TTL_MINUTES} minutes et ne sert qu'une fois. Ne le donnez à personne.`,
      "",
      "Vous n'avez rien demandé ? Ignorez ce message : aucun compte ne sera créé.",
    ].join("\n"),
  };
}

export function existingAccountMail(to: string): Mail {
  return {
    to,
    subject: "Vous avez déjà un compte DropZone",
    text: [
      "Bonjour,",
      "",
      "Une création de compte vient d'être demandée avec cette adresse, mais vous avez déjà un compte.",
      "",
      `Pour vous connecter : ${siteUrl()}/connexion`,
      "",
      "Vous n'avez rien demandé ? Ignorez ce message : votre compte n'a pas changé.",
    ].join("\n"),
  };
}
