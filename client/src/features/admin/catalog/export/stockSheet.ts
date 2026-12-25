import type { Sheet, SheetTable } from "@/features/admin/history/historySheet";
import { formatDate, formatPrice } from "@/lib/format";
import { ALERT_HEADS, labelSpan, stockDocument, type Row, type StockInput, type Table, type Value } from "./stockTables";

// La feuille PDF (et imprimée) du stock (refaite les 16 et 17/12) : elle dessine les tableaux de stockTables.ts, les mêmes
// que l'Excel, avec les mêmes colonnes, les mêmes bandes et les mêmes totaux. Une partie du PDF par onglet de l'Excel.

// Un montant sans « DA » (l'en-tête le dit, comme dans l'Excel) : « 120 000 » tient sur une ligne.
const show = (value: Value, money: boolean): string =>
  value === null ? "" : typeof value === "number" ? (money ? formatPrice(value).replace(/\s*DA$/, "") : String(value)) : value;
// Une ligne à mettre en gras ou sur fond clair, comme dans l'Excel.
const BOLD: Row["style"][] = ["band", "group", "subtotal", "total"];
const SHADED: Row["style"][] = ["band", "group", "total"];

function toTable(table: Table): SheetTable {
  // Au-delà de 12 colonnes (la fiche d'une occasion), le tableau est écrit plus petit pour tenir dans la page.
  const dense = table.columns.length > 12;
  const total = table.columns.reduce((sum, column) => sum + column.width, 0);
  const indexes = (keep: (row: Row) => boolean) => table.rows.flatMap((row, index) => (keep(row) ? [index] : []));
  return {
    title: table.title ?? undefined,
    accent: table.accent,
    head: table.columns.map((column) => column.head),
    rows: table.rows.map((row) => row.cells.map((value, index) => (index === 0 && row.style === "part" ? "   " : "") + show(value, table.columns[index].kind === "money"))),
    numeric: table.columns.flatMap((column, index) => (column.kind === "text" ? [] : [index])),
    // Les mêmes proportions que les colonnes de l'Excel ; un tableau très large (la fiche d'une occasion) laisse le PDF
    // mesurer ses colonnes d'après leur contenu, sinon les en-têtes se coupaient au milieu d'un mot (« Stocka ge »).
    widths: dense ? undefined : table.columns.map((column) => (column.width / total) * 100),
    boldRows: indexes((row) => BOLD.includes(row.style)),
    shadedRows: indexes((row) => SHADED.includes(row.style)),
    alertColumns: table.columns.flatMap(({ head }, index) => (ALERT_HEADS.includes(head) ? [index] : [])),
    totalRows: indexes((row) => row.style === "total"),
    spans: table.rows.map(labelSpan),
    dense,
  };
}

export type SheetInput = StockInput;

export function stockSheet(input: SheetInput): Sheet {
  const document = stockDocument(input);
  return {
    title: document.title,
    subtitle: `${document.units} en stock · valeur à la vente ${formatPrice(document.sale)}`,
    filters: document.choices,
    printedAt: formatDate(new Date().toISOString()),
    notes: [],
    blocks: document.pages.map((page, index) => ({
      title: index === 0 ? "Résumé" : page.title,
      accent: page.tables.length === 1 ? page.tables[0].accent : undefined,
      tables: page.tables.map(toTable),
      notes: page.notes,
      empty: page.tables.length === 0 ? (page.notes[0] ?? null) : null,
    })),
  };
}
