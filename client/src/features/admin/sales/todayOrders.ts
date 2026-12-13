// Les commandes du jour, à la date d'Alger (13/12). Avant, on partait de l'ouverture de la caisse : une livraison saisie
// avant l'ouverture n'apparaissait nulle part. `businessDate` est le jour de la commande, donné par le serveur.
export function ofToday<Order extends { businessDate: string }>(orders: Order[], now: Date = new Date()): Order[] {
  const today = now.toLocaleDateString("fr-CA", { timeZone: "Africa/Algiers" });
  return orders.filter((order) => order.businessDate.startsWith(today));
}
