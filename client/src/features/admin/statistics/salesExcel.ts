import type { FileContent } from "write-excel-file/browser";
import {
  ACCENTS,
  ALERT,
  banner,
  BLUE,
  cell,
  GREEN,
  HEADLINE,
  INK,
  LINE,
  linesIn,
  logoOn,
  MUTED,
  NIGHT,
  RED,
  TEXT_LINE,
  wide,
  WHITE,
  ZEBRA,
  type Accent,
  type ExcelCell,
  type ExcelSheet,
  type Style,
} from "@/features/admin/export/excelTheme";
import { NONE, type SalesColumn, type SalesDocument, type SalesPage, type Share, type Value } from "./salesTables";

// Le DESSIN de l'Excel des ventes (25/12, demande de Mehdi : un très beau tableau). Le contenu vient de salesTables.ts. Chaque page
// a le bandeau bleu nuit avec le logo, une ligne de la couleur de la page (rouge pour les occasions, bleu pour les neufs, comme
// partout sur le site), les groupes de colonnes, puis les lignes une sur deux teintées. Le haut et le client restent en place
// quand on défile, et chaque colonne se trie et se filtre. Les nombres et les dates restent de vrais nombres et de vraies dates.

const MONEY = '#,##0" DA"';

const alignOf = ({ kind, tone, width }: SalesColumn): Style["align"] => (kind === "money" ? "right" : kind !== "text" || tone === "badge" || width <= 13 ? "center" : "left");

// Un texte ou un montant ne colle pas au bord de sa case.
const padOf = (column: SalesColumn): Style => (alignOf(column) === "center" ? {} : { indent: 1 });

function toneOf(column: SalesColumn, value: Value, accent: Accent): Style {
  if (value === null) return {};
  if (column.tone === "strong") return { fontWeight: "bold" };
  if (column.tone === "badge") return { fontWeight: "bold", textColor: ACCENTS[accent].main, backgroundColor: ACCENTS[accent].soft };
  if (column.tone === "gain") return { fontWeight: "bold", textColor: Number(value) < 0 ? RED : GREEN };
  if (column.tone === "alert") return NONE.includes(String(value)) ? { textColor: MUTED } : ALERT;
  return {};
}

function pageSheet(page: SalesPage, document: SalesDocument, logo: FileContent | null): ExcelSheet {
  const { columns, rows, total, accent, notes } = page;
  const { main, head } = ACCENTS[accent];
  const width = columns.length;
  // Un filet blanc ou gris sépare les groupes de colonnes.
  const starts = columns.map((column, index) => index > 0 && column.group !== columns[index - 1].group);
  const edge = (index: number, color: string): Style => (starts[index] ? { leftBorderColor: color, leftBorderStyle: "medium" } : {});
  const groups = [...new Set(columns.map(({ group }) => group))].map((group) => ({ group, first: columns.findIndex((column) => column.group === group), span: columns.filter((column) => column.group === group).length }));
  const headHeight = Math.max(...columns.map((column) => linesIn(column.head, column.width - 4))) * TEXT_LINE + 13;

  const data: ExcelCell[][] = [
    banner(`${page.name} · ${document.period}`, width, 2),
    [
      ...wide(null, 2, { backgroundColor: main, height: HEADLINE }),
      ...wide(`${page.headline}   ·   ${document.choices}`, width - 2, { backgroundColor: main, textColor: WHITE, fontWeight: "bold", fontSize: 12, indent: 1, height: HEADLINE }),
    ],
    groups.flatMap(({ group, first, span }) => wide(group.toUpperCase(), span, { backgroundColor: NIGHT, textColor: WHITE, fontWeight: "bold", fontSize: 10, indent: 1, height: 20, ...edge(first, WHITE) })),
    columns.map((column, index) => cell(column.head, { backgroundColor: head, textColor: WHITE, fontWeight: "bold", align: alignOf(column) === "right" ? "center" : alignOf(column), ...(alignOf(column) === "left" ? { indent: 1 } : {}), wrap: true, height: headHeight, ...edge(index, WHITE) })),
    ...rows.map((row, line) => {
      const height = Math.max(...row.map((value, index) => linesIn(value, columns[index].width - 2))) * TEXT_LINE + 11;
      return row.map((value, index) =>
        cell(
          value,
          {
            textColor: INK,
            ...(line % 2 === 1 ? { backgroundColor: ZEBRA } : {}),
            bottomBorderColor: LINE,
            bottomBorderStyle: "thin",
            align: alignOf(columns[index]),
            ...padOf(columns[index]),
            wrap: true,
            height,
            ...toneOf(columns[index], value, accent),
            ...edge(index, "#AEB9DC"),
          },
          columns[index].kind === "money" ? MONEY : undefined,
        ),
      );
    }),
    ...(total
      ? [total.map((value, index) => cell(value, { backgroundColor: NIGHT, textColor: WHITE, fontWeight: "bold", fontSize: 12, ...(index === 0 ? { align: "left", indent: 1 } : { align: alignOf(columns[index]), ...padOf(columns[index]) }), height: 30 }, columns[index].kind === "money" ? MONEY : undefined))]
      : []),
    ...notes.map((note) => wide(note, width, { fontStyle: "italic", textColor: MUTED, height: 22 })),
  ];
  return {
    sheet: page.name,
    data,
    columns: columns.map((column) => ({ width: column.width })),
    stickyRowsCount: 4,
    stickyColumnsCount: 2,
    showGridLines: false,
    orientation: "landscape",
    // Les flèches de tri et de filtre, sur les en-têtes ; le total reste en dehors.
    ...(rows.length > 0 ? { autoFilter: { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: width } } } : {}),
    ...logoOn(logo),
  };
}

// Le bilan : huit colonnes de même largeur. Quatre cartes de deux colonnes, puis des tableaux avec leur part du total.
const GRID = 8;

function overviewSheet({ period, choices, overview }: SalesDocument, logo: FileContent | null): ExcelSheet {
  const { sales, units, revenue, profit, notes } = overview;
  const cards: { label: string; value: number; color: string; money: boolean }[] = [
    { label: "Ventes", value: sales, color: BLUE, money: false },
    { label: "Articles vendus", value: units, color: BLUE, money: false },
    { label: "Chiffre d'affaires", value: revenue, color: RED, money: true },
    profit === null
      ? { label: "Panier moyen", value: sales === 0 ? 0 : Math.round(overview.kinds.filter(({ label }) => label !== "Réparations").reduce((sum, one) => sum + one.revenue, 0) / sales), color: RED, money: true }
      : { label: "Bénéfice", value: profit, color: profit < 0 ? RED : GREEN, money: true },
  ];
  const gap = (height: number): ExcelCell[] => [{ height }];
  const cardRow = (style: (card: (typeof cards)[number]) => Style, value: (card: (typeof cards)[number]) => Value) =>
    cards.flatMap((card, index) => {
      const side: Style = index > 0 ? { leftBorderColor: WHITE, leftBorderStyle: "thick" } : {};
      return wide(value(card), 2, { backgroundColor: ZEBRA, align: "center", ...style(card), ...side }, card.money ? MONEY : "#,##0");
    });

  const data: ExcelCell[][] = [
    banner(`Bilan des ventes · ${period}`, GRID, 2),
    [...wide(null, 2, { backgroundColor: BLUE, height: HEADLINE }), ...wide(choices, GRID - 2, { backgroundColor: BLUE, textColor: WHITE, fontWeight: "bold", fontSize: 12, indent: 1, height: HEADLINE })],
    gap(14),
    cardRow((card) => ({ topBorderColor: card.color, topBorderStyle: "thick", textColor: MUTED, fontWeight: "bold", height: 26 }), (card) => card.label),
    cardRow((card) => ({ textColor: card.color, fontWeight: "bold", fontSize: 20, height: 40 }), (card) => card.value),
  ];
  const bars: NonNullable<ExcelSheet["conditionalFormatting"]> = [];

  // Un tableau : le nom (3 colonnes), les articles, le total (2), puis le bénéfice ou la part.
  function table(title: string, rows: Share[], color: string) {
    if (rows.length === 0) return;
    const heading: Style = { backgroundColor: NIGHT, textColor: WHITE, fontWeight: "bold", height: 24 };
    data.push(gap(18), wide(title, GRID, { textColor: color, fontWeight: "bold", fontSize: 14, height: 26, bottomBorderColor: color, bottomBorderStyle: "medium" }));
    data.push([
      ...wide("Nom", 3, { ...heading, indent: 1 }),
      ...wide("Quantité", 1, { ...heading, align: "center" }),
      ...wide("Total", 2, { ...heading, align: "center" }),
      ...wide(profit === null ? "Part du total" : "Bénéfice", 1, { ...heading, align: "center" }),
      ...wide(profit === null ? null : "Part du total", 1, { ...heading, align: "center" }),
    ]);
    const first = data.length + 1;
    rows.forEach((row, index) => {
      const style: Style = { textColor: INK, bottomBorderColor: LINE, bottomBorderStyle: "thin", height: Math.max(1, linesIn(row.label, 44)) * TEXT_LINE + 9, ...(index % 2 === 1 ? { backgroundColor: ZEBRA } : {}) };
      const part = cell(revenue === 0 ? 0 : row.revenue / revenue, { ...style, align: "center", textColor: MUTED }, "0%");
      data.push([
        ...wide(row.label, 3, { ...style, fontWeight: "bold", indent: 1, wrap: true }),
        cell(row.units, { ...style, align: "center" }, "#,##0"),
        ...wide(row.revenue, 2, { ...style, align: "right", indent: 1, fontWeight: "bold" }, MONEY),
        ...(row.profit === null
          ? [part, cell(null, style)]
          : [cell(row.profit, { ...style, align: "right", indent: 1, fontWeight: "bold", textColor: row.profit < 0 ? RED : GREEN }, MONEY), part]),
      ]);
    });
    bars.push({ cellRange: { from: { row: first, column: 5 }, to: { row: data.length, column: 5 } }, dataBar: { color: color === RED ? "#F7A8B6" : "#AEBEFF" } });
  }
  table("Ce qu'on a vendu", overview.kinds, BLUE);
  table("Où on a vendu", overview.channels, BLUE);
  table("Les meilleures ventes", overview.best, RED);
  if (notes.length > 0) data.push(gap(12), ...notes.map((note) => wide(note, GRID, { fontStyle: "italic", textColor: MUTED, wrap: true, height: 20 })));

  return { sheet: "Bilan", data, columns: Array.from({ length: GRID }, () => ({ width: 16 })), showGridLines: false, stickyRowsCount: 2, conditionalFormatting: bars, ...logoOn(logo) };
}

export const salesWorkbook = (document: SalesDocument, logo: FileContent | null): ExcelSheet[] => [overviewSheet(document, logo), ...document.pages.map((page) => pageSheet(page, document, logo))];
