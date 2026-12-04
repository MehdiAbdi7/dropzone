import { unstable_rethrow } from "next/navigation";
import type { Page } from "@/types/api";
import { describeFailure } from "./fetchFailure";
import { failedReadIsEmpty, SHOP_REVALIDATE_SECONDS, SHOP_TAG } from "./shopCache";

// Les lectures publiques des Server Components : appel direct de l'API (API_URL), et la réponse est GARDÉE (05/12,
// décision de Mehdi, pour la fluidité ; remplace « tout relire à chaque visite » du 05/11). Les pages de la boutique sont
// ainsi servies prêtes, sans attendre l'API. Elles sont refaites dès qu'une écriture du back-office réussit
// (refreshShop.ts), sinon au plus toutes les 60 s : à la première visite passé ce délai, l'ancienne page est servie et la
// nouvelle se prépare derrière. Le panier et la commande revérifient de toute façon prix et stock dans l'API.
// Ce qui dépend du visiteur n'est jamais gardé : voir serverFetch.ts.
// Dans un même rendu, Next ne fait qu'un appel par adresse, même demandée par plusieurs composants.
// Renvoie null pour une réponse 404 ou à la construction du site ; une autre panne échoue (voir shopCache.ts).
// Chaque échec laisse une ligne dans les logs (Vercel > Logs) : voir fetchFailure.ts.
async function readBody<T>(path: string): Promise<T | null> {
  const startedAt = performance.now();
  const building = process.env.NEXT_PHASE === "phase-production-build";
  let outcome: { status: number } | { error: unknown };
  try {
    const response = await fetch(`${process.env.API_URL}${path}`, {
      next: { revalidate: SHOP_REVALIDATE_SECONDS, tags: [SHOP_TAG] },
    });
    if (response.ok) {
      return (await response.json()) as T;
    }
    outcome = { status: response.status };
  } catch (error) {
    // Les erreurs internes de Next (rendu dynamique, redirect) doivent remonter :
    // les avaler figerait la page (piège vu le 24/10 avec l'export statique).
    unstable_rethrow(error);
    outcome = { error };
  }
  const message = describeFailure(path, outcome, performance.now() - startedAt);
  console.error(message);
  if (failedReadIsEmpty(outcome, building)) {
    return null;
  }
  throw new Error(message);
}

export async function publicFetch<T>(path: string): Promise<T | null> {
  const body = await readBody<{ data: T }>(path);
  return body ? body.data : null;
}

// Même chose pour une liste paginée : { data, pagination }.
export async function publicFetchPage<T>(path: string): Promise<Page<T> | null> {
  return readBody<Page<T>>(path);
}
