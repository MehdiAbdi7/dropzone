import type { FetchArgs } from "@reduxjs/toolkit/query";

// Les règles du cache des pages de la boutique (04/12, étendu le 05/12). Elles sont préparées d'avance et refaites après
// chaque écriture du back-office, sinon au plus toutes les 60 s (voir publicFetch.ts).
export const SHOP_TAG = "boutique";
// Rien n'est gardé sur le serveur de développement (26/12) : il lit l'API en ligne sans être prévenu des modifications faites dans le
// back-office en ligne, et montrait encore l'ancienne page.
export const SHOP_REVALIDATE_SECONDS = process.env.NODE_ENV === "development" ? 0 : 60;

// Une lecture a échoué : faut-il rendre « rien » (la page affiche son message) ou échouer ? Pendant un rafraîchissement,
// échouer garde la dernière bonne page : un réveil de Render ne la remplace jamais par « La boutique ne répond pas ».
// À la construction du site (`building`), rien n'est encore gardé et l'API peut être absente (image Docker) : on continue.
export function failedReadIsEmpty(outcome: { status: number } | { error: unknown }, building: boolean): boolean {
  return building || ("status" in outcome && outcome.status === 404);
}

// Une requête du navigateur qui peut changer ce que montre la boutique : toute écriture du back-office. Les commandes
// des clients ne sont pas concernées : le renouvellement des 60 s les couvre, et la commande revérifie prix et stock.
export function changesShop(args: string | FetchArgs): boolean {
  if (typeof args === "string") return false;
  const method = (args.method ?? "GET").toUpperCase();
  return method !== "GET" && args.url.startsWith("/admin");
}
