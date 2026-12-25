import { formatPrice } from "@/lib/format";
import { NONE, type SalesColumn, type SalesPage, type Tone, type Value } from "./salesTables";

// L'Excel des ventes remis en page pour une feuille A4 (25/12, demande de Mehdi). Ses trente colonnes n'y tiennent pas : chaque
// vente prend une ligne (client, produit, prix), et TOUT le reste de sa fiche s'écrit juste en dessous. Une colonne ajoutée à
// l'Excel arrive donc toute seule sur le papier.

export type PaperText = { text: string; tone?: Tone; loss: boolean };
export type PaperDetail = { label: string; text: string; alert: boolean };
export type PaperRow = { cells: PaperText[][]; details: PaperDetail[] };
export type PaperTable = { columns: { head: string; width: number; end: boolean }[]; rows: PaperRow[]; total: string[] | null };

// Les colonnes du papier : leur titre, leur part de la largeur et les colonnes de l'Excel qu'elles réunissent.
const COLUMNS: [string, number, string[]][] = [
  ["Date", 8, ["Date"]],
  ["Client", 16, ["Client", "Téléphone"]],
  ["Produit", 20, ["Produit", "Appareil", "Stockage", "Couleur"]],
  ["Vente", 10, ["N° de vente", "N° de réparation", "Canal"]],
  ["Qté", 4, ["Quantité"]],
  ["Avant remise", 10, ["Prix avant remise"]],
  ["Prix de vente", 10, ["Prix de vente"]],
  ["Total", 10, ["Total"]],
  ["Payé", 10, ["Payé"]],
  ["Prix d'achat", 10, ["Prix d'achat"]],
  ["Coût des pièces", 10, ["Coût des pièces"]],
  ["Bénéfice", 10, ["Bénéfice"]],
  ["Livraison", 9, ["Frais de livraison"]],
  ["Paiement", 14, ["Paiement"]],
];
// Le titre de la page le dit déjà : « Occasions » ou « Neufs ».
const SAID = ["État"];

const isNumber = (column: SalesColumn) => column.kind === "money" || column.kind === "count";

export function textOf(value: Value, kind: SalesColumn["kind"]): string {
  if (value === null) return "";
  if (value instanceof Date) return value.toLocaleDateString("fr-FR", { timeZone: "UTC" });
  return kind === "money" ? formatPrice(Number(value)) : String(value);
}

export function paperTable(page: SalesPage): PaperTable {
  const indexOf = (head: string) => page.columns.findIndex((column) => column.head === head);
  const columns = COLUMNS.map(([head, width, heads]) => {
    const from = heads.map(indexOf).filter((index) => index >= 0);
    return { head: from.length > 0 && indexOf(heads[0]) < 0 ? page.columns[from[0]].head : head, width, from };
  }).filter(({ from }) => from.length > 0);
  const shown = new Set(columns.flatMap(({ from }) => from));
  const rest = page.columns.flatMap((column, index) => (shown.has(index) || SAID.includes(column.head) ? [] : [index]));
  const full = columns.reduce((sum, { width }) => sum + width, 0);
  return {
    // Une réparation n'a ni « Produit » ni « Vente » : la colonne porte alors le nom de ce qu'elle montre.
    columns: columns.map(({ head, width, from }) => ({ head, width: (width / full) * 100, end: isNumber(page.columns[from[0]]) })),
    rows: page.rows.map((row) => ({
      cells: columns.map(({ from }) =>
        from.flatMap((index) => {
          const { kind, tone } = page.columns[index];
          const text = textOf(row[index], kind);
          return text ? [{ text, tone, loss: tone === "gain" && Number(row[index]) < 0 }] : [];
        }),
      ),
      details: rest.flatMap((index) => {
        const { head, kind, tone } = page.columns[index];
        const text = textOf(row[index], kind);
        return text ? [{ label: head, text, alert: tone === "alert" && !NONE.includes(text) }] : [];
      }),
    })),
    total: page.total ? columns.map(({ from }, index) => (index === 0 ? "TOTAL" : textOf(page.total![from[0]], page.columns[from[0]].kind))) : null,
  };
}
