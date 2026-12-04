import type { RepairStatus } from "../repairs/repairsView";

// Les tris des tableaux de bord par métier (04/12). Les listes viennent des routes habituelles : on ne garde ici
// que ce que le bloc annonce.

// Les réservations attendues un jour donné (« AAAA-MM-JJ »), de la plus tôt à la plus tard. La date arrive du
// serveur en texte, parfois avec l'heure : on compare le début.
export function todaysPickups<T extends { pickupDate: string | null; pickupTime?: string | null }>(orders: T[], today: string): T[] {
  return orders
    .filter((order) => order.pickupDate?.startsWith(today))
    .sort((a, b) => (a.pickupTime ?? "").localeCompare(b.pickupTime ?? ""));
}

export function repairsWithStatus<T extends { status: RepairStatus }>(repairs: T[], status: RepairStatus): T[] {
  return repairs.filter((repair) => repair.status === status);
}
