// Les commandes faites depuis l'ouverture de la caisse du jour (09/12). `openedAt` absent : la caisse n'est pas ouverte.
export function sinceOpening<Order extends { createdAt: string }>(orders: Order[], openedAt: string | undefined): Order[] {
  if (!openedAt) return [];
  const start = Date.parse(openedAt);
  return orders.filter((order) => Date.parse(order.createdAt) >= start);
}
