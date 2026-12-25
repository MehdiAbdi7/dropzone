import type { CellObject, FileContent, Image, SheetOptions } from "write-excel-file/browser";

// Le modèle commun des fichiers Excel du back-office (25/12, demande de Mehdi) : les couleurs, le bandeau avec le logo et les
// cellules. L'export des ventes et celui des produits le partagent ; le papier a les mêmes couleurs (styles/paper.css).

// La couleur d'une page : rouge pour les occasions, bleu pour les neufs, comme partout sur le site.
export type Accent = "refurbished" | "new" | "neutral";
type CellValue = string | number | Date | null;
export type ExcelCell = CellObject | null;
export type ExcelSheet = SheetOptions<FileContent> & { sheet: string; data: ExcelCell[][]; columns: { width: number }[] };

export const NIGHT = "#0A1030";
export const INK = "#141A33";
export const MUTED = "#6B7490";
// La ligne entre deux ventes : foncée, un gris clair ne se voyait pas (25/12, retour de Mehdi). Le papier et le PDF ont la même.
export const LINE = "#4A5680";
export const ZEBRA = "#F6F8FE";
export const WHITE = "#FFFFFF";
export const GREEN = "#0B7A44";
export const RED = "#D4143A";
export const BLUE = "#1437D8";
export const RED_SOFT = "#FDE9ED";
export const ACCENTS: Record<Accent, { main: string; soft: string; head: string }> = {
  refurbished: { main: RED, soft: RED_SOFT, head: "#8E0D27" },
  new: { main: BLUE, soft: "#E6EBFF", head: "#0F2791" },
  neutral: { main: "#33406B", soft: "#E9ECF6", head: "#222C50" },
};

// Les hauteurs, en points.
export const BANNER = 50;
export const HEADLINE = 24;
export const TEXT_LINE = 15;

export type Style = Omit<CellObject, "value" | "type" | "format">;
export function cell(value: CellValue, style: Style = {}, format?: string): ExcelCell {
  // Excel ignore le retrait (`indent`) d'une case sans alignement écrit.
  const base = { alignVertical: "center" as const, ...(style.indent ? { align: "left" as const } : {}), ...style };
  if (value === null || value === "") return base;
  if (value instanceof Date) return { ...base, value, type: Date, format: "dd/mm/yyyy" };
  if (typeof value === "number") return { ...base, value, type: Number, ...(format ? { format } : {}) };
  return { ...base, value, type: String };
}
// Une cellule étalée sur `span` colonnes : les suivantes sont vides.
export const wide = (value: CellValue, span: number, style: Style, format?: string): ExcelCell[] => [
  { ...cell(value, style, format), ...(span > 1 ? { columnSpan: span } : {}) } as ExcelCell,
  ...Array<ExcelCell>(span - 1).fill(null),
];

// Le bandeau du haut : la place du logo sur `lead` colonnes, puis le titre.
export const banner = (title: string, width: number, lead: number, fontSize = 18): ExcelCell[] => [
  ...wide(null, lead, { backgroundColor: NIGHT, height: BANNER }),
  ...wide(title, width - lead, { backgroundColor: NIGHT, textColor: WHITE, fontWeight: "bold", fontSize, indent: 1, wrap: true, height: BANNER }),
];

export const logoOn = (logo: FileContent | null): { images?: Image[] } =>
  logo ? { images: [{ content: logo, contentType: "image/png", width: 740, height: 210, dpi: 452, anchor: { row: 1, column: 1 }, offsetX: 10, offsetY: 11, title: "DropZone" }] } : {};

// Combien de lignes un texte prend dans sa colonne : Excel n'ajuste pas toujours la hauteur seul (sur téléphone, jamais).
export const linesIn = (value: CellValue, width: number): number =>
  typeof value === "string" ? value.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil((line.length * 1.12) / width)), 0) : 1;


// Le fond d'un vrai défaut, d'une pièce changée ou d'une limitation : il se repère d'un coup d'œil.
export const ALERT: Style = { textColor: ACCENTS.refurbished.head, backgroundColor: RED_SOFT };

// Sans le logo (le réseau manque), le fichier sort quand même.
export const EXPORT_LOGO = "/logo-dropzone-excel.png";
export const loadExportLogo = (): Promise<Blob | null> => fetch(EXPORT_LOGO).then((answer) => (answer.ok ? answer.blob() : null)).catch(() => null);
