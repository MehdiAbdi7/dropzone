"use server";

import { updateTag } from "next/cache";
import { getCurrentUser } from "./serverFetch";
import { SHOP_TAG } from "./shopCache";

// Refait l'Accueil et la Boutique après une écriture du back-office. Une action serveur peut être appelée par n'importe
// qui : seul le personnel connecté est écouté.
export async function refreshShop(): Promise<void> {
  const user = await getCurrentUser();
  if (user && user.role !== "customer") {
    updateTag(SHOP_TAG);
  }
}
