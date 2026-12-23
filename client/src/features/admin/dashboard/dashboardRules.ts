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

// « Comparé à hier », sous un chiffre du jour : l'écart en clair, et son sens pour la couleur.
export function versusYesterday(today: number, yesterday: number, format: (value: number) => string): { text: string; trend: -1 | 0 | 1 } {
  const gap = today - yesterday;
  if (gap === 0) return { text: "comme hier", trend: 0 };
  return { text: `${format(Math.abs(gap))} de ${gap > 0 ? "plus" : "moins"} qu'hier`, trend: gap > 0 ? 1 : -1 };
}
