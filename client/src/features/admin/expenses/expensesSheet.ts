import type { Expense, ExpensesPeriod } from "@/features/admin/api/expensesApi";
import { formatDate, formatPrice } from "@/lib/format";
import { fullDate, type Sheet, type SheetBlock } from "@/features/admin/history/historySheet";
import { netProfit } from "./expensesView";

// Le contenu de la feuille des Dépenses (06/12), sans mise en forme : le même modèle `Sheet` que l'Historique, donc la
// même feuille imprimée (HistoryPrintSheet) et le même PDF (historyPdf). Les chiffres sont écrits UNE fois ici.

export type ExpensePrintSection = "summary" | "list" | "changes";
export const EXPENSE_PRINT_SECTIONS: { key: ExpensePrintSection; label: string }[] = [
  { key: "summary", label: "Bilan (bénéfice net, cumul par catégorie)" },
  { key: "list", label: "Liste des dépenses" },
  { key: "changes", label: "Corrections et annulations" },
];

export type ExpensesSheetInput = {
  sections: ExpensePrintSection[];
  subtitle: string;
  data: ExpensesPeriod;
  // Le bénéfice des ventes de la même période (l'Historique) ; null tant qu'il n'est pas chargé.
  profit: number | null;
  // Les montants suivent le code des prix d'achat : sans lui, ils ne sont pas imprimés.
  showAmounts: boolean;
};

export function expensesSheet({ sections, subtitle, data, profit, showAmounts }: ExpensesSheetInput): Sheet {
  const money = (value: number) => (showAmounts ? formatPrice(value) : "—");
  const { totals } = data;
  const has = (section: ExpensePrintSection) => sections.includes(section);

  const summary = (): SheetBlock => ({
    title: "Bilan des dépenses",
    tables: [
      {
        head: ["Indicateur", "Montant"],
        rows: [
          ...(profit === null ? [] : [["Bénéfice avant charges", money(profit)]]),
          ["Charges de la période (fixes réparties)", money(data.counted)],
          ...(profit === null ? [] : [["Bénéfice net après charges", money(netProfit(profit, data.counted))]]),
          ["Achats de marchandise (pas dans le bénéfice net)", money(totals.stock)],
          ["Total sorti", money(totals.total)],
        ],
        numeric: [1],
        bold: [1],
      },
      {
        head: ["Catégorie", "Type", "Dépenses", "Total"],
        rows: totals.byCategory.map((category) => [category.name, category.isGoods ? "Achat de marchandise" : "Charge", String(category.count), money(category.total)]),
        numeric: [2, 3],
      },
    ],
    notes: ["Les achats de marchandise ne sont pas retranchés du bénéfice : leur prix d'achat l'est déjà à la vente."],
    empty: null,
  });

  const counted = data.expenses.filter((expense) => expense.voidedAt === null);
  const voidedCount = data.expenses.length - counted.length;
  const list = (): SheetBlock => ({
    title: "Liste des dépenses",
    tables: [
      {
        head: ["Date", "Catégorie", "Description", "Montant"],
        rows: counted.map((expense) => [fullDate(expense.spentOn), expense.categoryName, expense.note ? `${expense.description}\n${expense.note}` : expense.description, money(expense.amount)]),
        foot: ["Total", "", "", money(totals.total)],
        numeric: [3],
      },
    ],
    notes: voidedCount > 0 ? [`${voidedCount} dépense${voidedCount > 1 ? "s" : ""} annulée${voidedCount > 1 ? "s" : ""}, non comptée${voidedCount > 1 ? "s" : ""}.`] : [],
    empty: counted.length === 0 ? "Aucune dépense sur cette période." : null,
  });

  const traces = data.expenses.flatMap((expense: Expense) => expense.changes.map((change) => ({ expense, change })));
  const changes = (): SheetBlock => ({
    title: "Corrections et annulations",
    tables: [
      {
        head: ["Quand", "Qui", "Quoi"],
        rows: traces.map(({ expense, change }) => [formatDate(change.createdAt), change.userName ?? "—", `${expense.description} (${expense.categoryName}) : ${showAmounts || change.kind === "voided" ? change.summary : "montants masqués"}`]),
        numeric: [],
      },
    ],
    notes: [],
    empty: traces.length === 0 ? "Aucune correction ni annulation sur cette période." : null,
  });

  const blocks: SheetBlock[] = [];
  if (has("summary")) blocks.push(summary());
  if (has("list")) blocks.push(list());
  if (has("changes")) blocks.push(changes());
  return {
    title: "Dépenses",
    subtitle,
    filters: null,
    printedAt: formatDate(new Date().toISOString()),
    notes: showAmounts ? [] : ["Montants non imprimés : le code des prix d'achat n'a pas été saisi."],
    blocks,
  };
}
