import type { Mail } from "../../config/mail.js";
import { CODE_TTL_MINUTES } from "./emailCode.js";
import { siteUrl } from "./registrationMails.js";

// Les emails du mot de passe oublié. Comme à l'inscription, aucun texte venu du formulaire n'y est repris.
const IGNORE = "Vous n'avez rien demandé ? Ignorez ce message : votre mot de passe n'a pas changé.";

export function resetCodeMail(to: string, code: string): Mail {
  return {
    to,
    subject: `${code} est votre code DropZone`,
    text: [
      "Bonjour,",
      "",
      `Votre code pour choisir un nouveau mot de passe DropZone : ${code}`,
      "",
      `Il est valable ${CODE_TTL_MINUTES} minutes et ne sert qu'une fois. Ne le donnez à personne.`,
      "",
      IGNORE,
    ].join("\n"),
  };
}

export function noAccountMail(to: string): Mail {
  return {
    to,
    subject: "Mot de passe DropZone",
    text: [
      "Bonjour,",
      "",
      "Un nouveau mot de passe vient d'être demandé pour cette adresse, mais il n'y a aucun compte DropZone avec elle.",
      "",
      `Pour créer un compte : ${siteUrl()}/inscription`,
      "",
      "Vous n'avez rien demandé ? Ignorez ce message.",
    ].join("\n"),
  };
}

export function resetRefusedMail(to: string): Mail {
  return {
    to,
    subject: "Mot de passe DropZone",
    text: [
      "Bonjour,",
      "",
      "Un nouveau mot de passe vient d'être demandé pour votre compte, mais il ne peut pas être réinitialisé par email.",
      "Adressez-vous à l'administrateur de la boutique.",
      "",
      IGNORE,
    ].join("\n"),
  };
}

export function passwordChangedMail(to: string): Mail {
  return {
    to,
    subject: "Votre mot de passe a changé",
    text: [
      "Bonjour,",
      "",
      "Le mot de passe de votre compte DropZone vient d'être changé. Les autres appareils connectés ont été déconnectés.",
      "",
      `Ce n'est pas vous ? Choisissez tout de suite un nouveau mot de passe : ${siteUrl()}/mot-de-passe-oublie`,
      "Et changez aussi le mot de passe de votre boîte email.",
    ].join("\n"),
  };
}
