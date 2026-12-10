// La fiche d'état est recopiée dans la commande en une seule ligne, séparée par des « · » (product.service, côté API).
export function reportParts(report: string | null): string[] {
  return report ? report.split(" · ") : [];
}

// La même fiche en lignes « libellé, valeur », pour la présenter en tableau (10/12, panier). Les détails sont écrits en
// dernier et en texte libre : tout ce qui suit leur appartient.
export function reportRows(report: string | null): { label: string; value: string }[] {
  const [facts, ...details] = (report ?? "").split("Détails : ");
  const rows = reportParts(facts.replace(/ · $/, "")).map((fact) => {
    const [, label, value] = /^(Note|Batterie|Réf\.|[^:]+ :) (.+)$/.exec(fact) ?? [null, "Boîte", fact];
    return { label: label.replace(" :", ""), value: value.charAt(0).toUpperCase() + value.slice(1) };
  });
  return details.length ? [...rows, { label: "Détails", value: details.join("Détails : ") }] : rows;
}

// Le prix à écrire sur une ligne. null quand il n'apprend rien : un cadeau (déjà écrit « Offert »), ou une ligne qui
// vaut à elle seule le total, affiché juste dessous.
export function linePrice(item: { unitPrice: number; quantity: number; isGift: boolean }, total: number): number | null {
  const amount = item.unitPrice * item.quantity;
  return item.isGift || amount === total ? null : amount;
}
