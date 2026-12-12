import { homeFor } from "@/features/admin/access";
import type { User } from "@/types/api";
import { rememberAccount } from "./accountMemory";
import { safeNext } from "./safeNext";

// Une fois connecté (mot de passe seul, ou code de l'administrateur) : un vrai chargement de page, pas router.push
// (06/11). Le routeur de Next garde en mémoire la réponse de /compte reçue avant la connexion, « va sur /connexion »
// (proxy.ts), et router.push la rejouait : on restait sur la page de connexion. Le cookie vient de changer : toute
// l'application se recharge avec lui (le panier est gardé dans localStorage, il ne se perd pas).
// `suite` est vérifié par safeNext.ts : jamais une adresse d'un autre site. Lu dans l'adresse au moment de l'envoi :
// la mise en page partagée avec l'inscription ne reçoit pas les paramètres.
export function enterAccount(user: User) {
  rememberAccount(user);
  const suite = new URLSearchParams(window.location.search).get("suite") ?? undefined;
  window.location.assign(safeNext(suite, homeFor(user.role), window.location.origin));
}
