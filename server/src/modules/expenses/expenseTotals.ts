// Les totaux des dépenses d'une période (06/12), sans base de données : le service lui donne les lignes, elle additionne.
//
// Trois chiffres, parce que le bénéfice des ventes retranche déjà le prix d'achat de chaque produit vendu :
//  - `total`     : tout l'argent sorti (charges + achats de marchandise) ;
//  - `operating` : les charges de fonctionnement (loyer, électricité…). C'est la seule qui se retranche du bénéfice ;
//  - `stock`     : les achats de marchandise (PC, smartphones, pièces). Les retrancher aussi compterait leur coût deux fois.

export type ExpenseRow = {
  amount: number;
  categoryId: number;
  categoryName: string;
  // Catégorie « achat de marchandise » : sa dépense ne diminue pas le bénéfice net.
  isGoods: boolean;
  // Une dépense annulée reste visible dans la liste mais ne compte plus.
  voided: boolean;
};

export type CategoryTotal = { categoryId: number; name: string; isGoods: boolean; total: number; count: number };
export type ExpenseTotals = { total: number; operating: number; stock: number; byCategory: CategoryTotal[] };

export function expenseTotals(rows: ExpenseRow[]): ExpenseTotals {
  const totals: ExpenseTotals = { total: 0, operating: 0, stock: 0, byCategory: [] };
  const categories = new Map<number, CategoryTotal>();
  for (const row of rows) {
    if (row.voided) continue;
    totals.total += row.amount;
    if (row.isGoods) totals.stock += row.amount;
    else totals.operating += row.amount;
    const category = categories.get(row.categoryId) ?? { categoryId: row.categoryId, name: row.categoryName, isGoods: row.isGoods, total: 0, count: 0 };
    category.total += row.amount;
    category.count += 1;
    categories.set(row.categoryId, category);
  }
  totals.byCategory = [...categories.values()].sort((a, b) => b.total - a.total);
  return totals;
}
