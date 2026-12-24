import { MAX_UNIT_PRICE, pricesToSend } from "@/features/admin/sales/ticket";

export type NegotiableItem = {
  id: number;
  name: string;
  quantity: number;
  unitPrice: number;
  listPrice: number | null;
  isGift: boolean;
  condition?: "new" | "refurbished";
  // Absent : l'API ne l'a pas envoyé (code pas tapé). null : prix d'achat non renseigné.
  unitCost?: number | null;
};

// L'état de la négociation d'une commande pas encore payée (16/11, lot 3) : `prices` = les prix saisis
// par ligne (absent = inchangé, NaN = champ vidé). Rend ce qu'on envoie, le nouveau total (frais de
// livraison gardés) et le problème éventuel. Les cadeaux ne se négocient pas : ignorés.
export function negotiationState(items: NegotiableItem[], prices: Record<number, number>, shippingFee: number) {
  const lines = items.filter((item) => !item.isGift);
  const entered = lines.map((item) => ({
    item,
    unitPrice: item.id in prices ? prices[item.id] : item.unitPrice,
  }));
  const bad = entered.find(({ unitPrice }) => !Number.isInteger(unitPrice) || unitPrice < 0 || unitPrice > MAX_UNIT_PRICE);
  if (bad) {
    // Un prix invalide : rien n'est envoyé et le total n'est pas calculé (NaN, la page affiche « — »).
    return {
      toSend: [],
      total: Number.NaN,
      problem: `Prix de « ${bad.item.name} » : un nombre entier de dinars, de 0 à 10 000 000.`,
    };
  }
  return {
    toSend: pricesToSend(entered.map(({ item, unitPrice }) => ({ id: item.id, unitPrice, originalPrice: item.unitPrice }))),
    total: entered.reduce((sum, { item, unitPrice }) => sum + unitPrice * item.quantity, 0) + shippingFee,
    problem: null as string | null,
  };
}

// Le bénéfice au prix accordé (15/12), par article et pour la commande. Un cadeau n'a pas de ligne mais son prix d'achat
// se retranche du total. Un prix d'achat manquant ou un prix vidé : null, jamais un faux chiffre.
export function negotiationProfit(items: NegotiableItem[], prices: Record<number, number>) {
  const profits = items.map((item) => {
    const price = item.id in prices && !item.isGift ? prices[item.id] : item.unitPrice;
    return { item, profit: item.unitCost == null || Number.isNaN(price) ? null : (price - item.unitCost) * item.quantity };
  });
  return {
    lines: Object.fromEntries(profits.filter(({ item }) => !item.isGift).map(({ item, profit }) => [item.id, profit])),
    total: profits.some(({ profit }) => profit === null) ? null : profits.reduce((sum, { profit }) => sum + profit!, 0),
  };
}
