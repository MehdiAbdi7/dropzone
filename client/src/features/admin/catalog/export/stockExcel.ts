import type { FileContent } from "write-excel-file/browser";
import {
  ACCENTS,
  ALERT,
  banner,
  cell,
  INK,
  LINE,
  linesIn,
  logoOn,
  MUTED,
  NIGHT,
  TEXT_LINE,
  wide,
  WHITE,
  ZEBRA,
  type Accent,
  type ExcelCell,
  type ExcelSheet,
  type Style,
} from "@/features/admin/export/excelTheme";
import { ALERT_HEADS, labelSpan, stockDocument, type Column, type Row, type StockInput, type Table } from "./stockTables";

// Le DESSIN de l'Excel du stock, au modèle de l'Excel des ventes (25/12, demande de Mehdi) : excelTheme.ts. Il dessine les
// tableaux de stockTables.ts, les mêmes que le PDF. Un onglet par page : le bandeau avec le logo, les choix faits, puis les
// tableaux, bleus pour les neufs et rouges pour les occasions. Les nombres restent des nombres : on peut les additionner.

export type ExcelInput = StockInput;

// `#,##0` : Excel y met l'espace ou la virgule de la langue du PC. « DA » est déjà dans l'en-tête.
const NUMBER = "#,##0";
// Le logo prend à peu près cette largeur, en caractères.
const LOGO_WIDTH = 24;
const STRONG = ["Référence", "Produit", "Prix (DA)", "Note"];

// Excel refuse \ / ? * : [ ] dans un nom d'onglet, plus de 31 caractères, et deux fois le même nom.
export function sheetName(name: string, taken: Set<string>): string {
  const clean = name.replace(/[\\/?*:[\]]/g, " ").replace(/\s+/g, " ").trim() || "Feuille";
  let result = clean.slice(0, 31).trim();
  for (let index = 2; taken.has(result.toLowerCase()); index += 1) result = `${clean.slice(0, 28).trim()} ${index}`;
  taken.add(result.toLowerCase());
  return result;
}

const alignOf = (column: Column, index: number): Style["align"] =>
  column.kind === "money" ? "right" : column.kind === "count" || (index > 0 && column.width <= 12) ? "center" : "left";
// Un texte ou un montant ne colle pas au bord de sa case.
const placeOf = (column: Column, index: number): Style => (alignOf(column, index) === "center" ? { align: "center" } : { align: alignOf(column, index), indent: 1 });

function rowStyle(style: Row["style"], accent: Accent, odd: boolean): Style {
  const { main, soft } = ACCENTS[accent];
  const base: Style = { textColor: INK, bottomBorderColor: LINE, bottomBorderStyle: "thin", wrap: true };
  if (style === "total") return { ...base, backgroundColor: NIGHT, textColor: WHITE, fontWeight: "bold", fontSize: 12 };
  if (style === "band" || style === "group") return { ...base, backgroundColor: soft, textColor: main, fontWeight: "bold" };
  if (style === "subtotal") return { ...base, fontWeight: "bold", topBorderColor: main, topBorderStyle: "thin" };
  return { ...base, ...(odd ? { backgroundColor: ZEBRA } : {}) };
}

function rowCells(row: Row, { columns, accent }: Table, odd: boolean): ExcelCell[] {
  // Le titre d'une partie, ou le nom d'un sous-total, étalé sur les cases vides qui le suivent.
  const span = labelSpan(row);
  const room = (index: number) => (index === 0 && span > 1 ? columns.slice(0, span).reduce((sum, column) => sum + column.width, 0) : columns[index].width) - 2;
  const lines = Math.max(...row.cells.map((value, index) => (index > 0 && index < span ? 1 : linesIn(value, room(index)))));
  const base: Style = { ...rowStyle(row.style, accent, odd), height: lines * TEXT_LINE + (row.style === "total" ? 14 : 9) };
  const cells = row.cells.slice(span).map((value, at) => {
    const index = span + at;
    const { head, kind } = columns[index];
    const line = row.style === "line" && value !== null;
    return cell(
      value,
      {
        ...base,
        ...placeOf(columns[index], index),
        ...(line && STRONG.includes(head) ? { fontWeight: "bold" } : {}),
        ...(line && head === "État" ? { fontWeight: "bold", textColor: ACCENTS[accent].main, backgroundColor: ACCENTS[accent].soft } : {}),
        ...(line && ALERT_HEADS.includes(head) ? ALERT : {}),
      },
      kind === "text" ? undefined : NUMBER,
    );
  });
  return [...wide(row.cells[0], span, { ...base, indent: row.style === "part" ? 3 : 1, ...(row.style === "line" ? { fontWeight: "bold" } : {}) }), ...cells];
}

function tableRows(table: Table, width: number): ExcelCell[][] {
  const { main, head } = ACCENTS[table.accent];
  const headHeight = Math.max(...table.columns.map((column) => linesIn(column.head, column.width - 3))) * TEXT_LINE + 11;
  return [
    ...(table.title
      ? [[{ height: 16 }], wide(table.title, width, { textColor: main, fontWeight: "bold", fontSize: 14, height: 26, bottomBorderColor: main, bottomBorderStyle: "medium" })]
      : []),
    table.columns.map((column, index) =>
      cell(column.head, { backgroundColor: head, textColor: WHITE, fontWeight: "bold", wrap: true, height: headHeight, ...(alignOf(column, index) === "left" ? { indent: 1 } : { align: "center" }) }),
    ),
    ...table.rows.map((row, index) => rowCells(row, table, index % 2 === 1)),
  ];
}

export function stockWorkbook(input: ExcelInput, logo: FileContent | null = null): ExcelSheet[] {
  const document = stockDocument(input);
  const taken = new Set<string>();
  return document.pages.map((page) => {
    // La largeur de l'onglet : celle de son plus large tableau. Sans aucun produit, il reste la place du bandeau et de la note.
    const widest = page.tables.reduce<number[]>((all, table) => (table.columns.length > all.length ? table.columns.map((column) => column.width) : all), []);
    const columns = widest.length > 0 ? widest : [LOGO_WIDTH, 70];
    const width = columns.length;
    const total = columns.reduce((sum, one) => sum + one, 0);
    // Les premières colonnes, assez larges ensemble pour le logo.
    let lead = 1;
    for (let sum = columns[0]; sum < LOGO_WIDTH && lead < width - 1; lead += 1) sum += columns[lead];
    const single = page.tables.length === 1;
    const { main } = ACCENTS[single ? page.tables[0].accent : "new"];
    return {
      sheet: sheetName(page.name, taken),
      columns: columns.map((one) => ({ width: one })),
      // Le bandeau, les choix et (sur la page d'un paquet) les en-têtes restent visibles quand on descend.
      stickyRowsCount: single ? 3 : 2,
      showGridLines: false,
      orientation: "landscape",
      data: [
        banner(page.title, width, lead, page.title.length > 50 ? 13 : 16),
        wide(document.choices, width, { backgroundColor: main, textColor: WHITE, fontWeight: "bold", wrap: true, indent: 1, height: linesIn(document.choices, total) * TEXT_LINE + 9 }),
        ...page.tables.flatMap((table) => tableRows(table, width)),
        ...page.notes.map((note) => wide(note, width, { fontStyle: "italic", textColor: MUTED, wrap: true, height: linesIn(note, total) * TEXT_LINE + 9 })),
      ],
      ...logoOn(logo),
    };
  });
}
