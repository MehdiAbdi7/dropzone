// Le fichier Excel du stock (refait les 16 et 17/12) : il dessine les tableaux de stockTables.ts, les mêmes que le PDF. Un
// onglet par page : le titre et la date, les choix faits, puis les tableaux. Les en-têtes en bleu nuit, la bande d'une partie
// et le total en bleu clair, les sous-totaux en gras. Les nombres restent des nombres : on peut les additionner et les trier
// dans Excel. Sans la bibliothèque qui écrit le fichier (chargée seulement au clic).
import { labelSpan, stockDocument, type Column, type Row, type StockInput, type Value } from "./stockTables";

type Style = {
  fontWeight?: "bold";
  fontStyle?: "italic";
  fontSize?: number;
  textColor?: string;
  backgroundColor?: string;
  format?: string;
  wrap?: boolean;
  alignVertical?: "top";
  columnSpan?: number;
  indent?: number;
};
// Un texte ou un nombre ; une cellule vide est `{}`, une cellule couverte par sa voisine fusionnée est `null`.
export type ExcelCell = (Style & { value?: string; type?: StringConstructor }) | (Style & { value?: number; type?: NumberConstructor }) | null;
export type ExcelSheet = { sheet: string; data: ExcelCell[][]; columns: { width: number }[]; stickyRowsCount: number };
export type ExcelInput = StockInput;

const BAND = "#DCE3FF";
const HEAD = "#1F2A44";
const SECTION = "#2B37E0";
const text = (value: string, style: Style = {}): ExcelCell => ({ value, type: String, alignVertical: "top", wrap: true, ...style });
// Une ligne d'une seule cellule étalée sur toute la largeur (le titre, les choix faits, la bande d'une partie).
const wide = (cell: ExcelCell, width: number): ExcelCell[] => [cell && { ...cell, columnSpan: width }, ...Array<ExcelCell>(width - 1).fill(null)];

// Excel refuse \ / ? * : [ ] dans un nom d'onglet, plus de 31 caractères, et deux fois le même nom.
export function sheetName(name: string, taken: Set<string>): string {
  const clean = name.replace(/[\\/?*:[\]]/g, " ").replace(/\s+/g, " ").trim() || "Feuille";
  let result = clean.slice(0, 31).trim();
  for (let index = 2; taken.has(result.toLowerCase()); index += 1) result = `${clean.slice(0, 28).trim()} ${index}`;
  taken.add(result.toLowerCase());
  return result;
}

const ROW_STYLES: Record<Row["style"], Style> = {
  line: {},
  band: { fontWeight: "bold", backgroundColor: BAND },
  group: { fontWeight: "bold", backgroundColor: BAND },
  part: {},
  subtotal: { fontWeight: "bold" },
  total: { fontWeight: "bold", backgroundColor: BAND },
};

// Une case : un montant au format « 1 250 000 », un nombre, ou un texte ; vide quand il n'y a rien.
function cell(value: Value, column: Column, style: Style): ExcelCell {
  if (value === null || value === "") return { ...style };
  if (typeof value === "number") return { value, type: Number, alignVertical: "top", ...(column.kind === "money" ? { format: "# ##0" } : {}), ...style };
  return text(value, style);
}

function rowCells(row: Row, columns: Column[]): ExcelCell[] {
  const style = ROW_STYLES[row.style];
  // Le titre d'une partie, ou le nom d'un sous-total, étalé sur les cases vides qui le suivent.
  const span = labelSpan(row);
  if (span > 1) return [...wide(text(String(row.cells[0]), style), span), ...row.cells.slice(span).map((value, index) => cell(value, columns[span + index], style))];
  return row.cells.map((value, index) => cell(value, columns[index], index === 0 && row.style === "part" ? { ...style, indent: 1 } : style));
}

export function stockWorkbook(input: ExcelInput): ExcelSheet[] {
  const document = stockDocument(input);
  const taken = new Set<string>();
  return document.pages.map((page) => {
    // La largeur de l'onglet : celle de son plus large tableau.
    const columns = page.tables.reduce<Column[]>((widest, table) => (table.columns.length > widest.length ? table.columns : widest), []);
    const width = Math.max(columns.length, 1);
    const several = page.tables.length > 1;
    return {
      sheet: sheetName(page.name, taken),
      // Le titre, les choix et (sur la page d'un paquet) les en-têtes restent visibles quand on descend.
      stickyRowsCount: several ? 2 : 3,
      columns: columns.map((column) => ({ width: column.width })),
      data: [
        wide(text(page.title, { fontWeight: "bold", fontSize: 14, wrap: false }), width),
        wide(text(document.choices, { fontStyle: "italic", textColor: "#555555" }), width),
        ...page.tables.flatMap((table) => [
          ...(table.title ? [wide({}, width), wide(text(table.title.toUpperCase(), { fontWeight: "bold", fontSize: 13, textColor: "#FFFFFF", backgroundColor: SECTION }), width)] : []),
          table.columns.map((column) => text(column.head, { fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: HEAD })),
          ...table.rows.map((row) => rowCells(row, table.columns)),
        ]),
        ...page.notes.map((note) => wide(text(note, { fontStyle: "italic" }), width)),
      ],
    };
  });
}
