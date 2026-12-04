import { unstable_rethrow } from "next/navigation";
import type { Page } from "@/types/api";
import { describeFailure } from "./fetchFailure";
import { failedReadIsEmpty, SHOP_REVALIDATE_SECONDS, SHOP_TAG } from "./shopCache";

// Les lectures publiques GARDÉES, pour l'Accueil et `/boutique` seulement (04/12, décision de Mehdi, pour la fluidité) :
// les deux pages sont servies prêtes, sans attendre l'API. Elles sont refaites dès qu'une écriture du back-office réussit
// (refreshShop.ts), sinon au plus toutes les 60 s : à la première visite passé ce délai, l'ancienne page est servie et la
// nouvelle se prépare derrière. Les autres pages gardent publicFetch.ts, qui relit tout à chaque visite.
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

export async function cachedFetch<T>(path: string): Promise<T | null> {
  const body = await readBody<{ data: T }>(path);
  return body ? body.data : null;
}

// Même chose pour une liste paginée : { data, pagination }.
export async function cachedFetchPage<T>(path: string): Promise<Page<T> | null> {
  return readBody<Page<T>>(path);
}
