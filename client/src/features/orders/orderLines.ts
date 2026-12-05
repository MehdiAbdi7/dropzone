// La fiche d'état est recopiée dans la commande en une seule ligne, séparée par des « · » (product.service, côté API).
export function reportParts(report: string | null): string[] {
  return report ? report.split(" · ") : [];
}

// Le prix à écrire sur une ligne. null quand il n'apprend rien : un cadeau (déjà écrit « Offert »), ou une ligne qui
// vaut à elle seule le total, affiché juste dessous.
export function linePrice(item: { unitPrice: number; quantity: number; isGift: boolean }, total: number): number | null {
  const amount = item.unitPrice * item.quantity;
  return item.isGift || amount === total ? null : amount;
}
