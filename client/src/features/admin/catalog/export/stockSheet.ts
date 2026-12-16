import type { SheetProduct } from "@/features/admin/api/catalogSheetApi";
import type { Sheet, SheetTable } from "@/features/admin/history/historySheet";
import { formatDate, formatPrice } from "@/lib/format";
import { arrange, conditionText, exportLines, exportTitle, filtersText, LEVEL_LABELS, optionsText, stateDetails, totalsOf, warrantyText, type Filters, type Line, type SortBy } from "./stockExport";

// La feuille PDF (et imprimée) du stock (refaite le 17/12) : le même modèle `Sheet` que les autres feuilles, donc le même
// PDF. En haut, le titre avec la date et les choix faits ; puis le résumé (chaque paquet et ses parties) ; puis un bloc par
// paquet, avec un tableau par partie (« Apple · iPhone 15 · Neufs ») et son sous-total. Mêmes choix que le fichier Excel.

export type SheetInput = { products: SheetProduct[]; filters: Filters; sortBy: SortBy; withPurchase: boolean; day: string };

const plural = (value: number, word: string) => `${value} ${word}${value > 1 ? "s" : ""}`;

export function stockSheet({ products, filters, sortBy, withPurchase, day }: SheetInput): Sheet {
  const lines = exportLines(products, filters);
  const { level, groups } = arrange(lines, sortBy);
  const all = totalsOf(lines);
  const sheet: Sheet = {
    title: exportTitle(lines, filters, day),
    subtitle: `${plural(all.units, "appareil")} · ${plural(all.variants, "variante")} · valeur à la vente ${formatPrice(all.sale)}`,
    filters: filtersText(products, filters, sortBy),
    printedAt: formatDate(new Date().toISOString()),
    notes: [],
    blocks: [],
  };
  if (lines.length === 0) {
    sheet.blocks.push({ title: "Résumé", tables: [], notes: [], empty: "Aucun produit ne correspond aux choix." });
    return sheet;
  }

  // Le résumé : chaque paquet, puis ses parties en retrait.
  const figures = (part: Line[]) => {
    const totals = totalsOf(part);
    const none = totals.unknown === totals.variants;
    return [String(totals.variants), String(totals.units), formatPrice(totals.sale), ...(withPurchase ? (none ? ["—", "—"] : [formatPrice(totals.cost), formatPrice(totals.margin)]) : [])];
  };
  const summaryHead = [LEVEL_LABELS[level], "Variantes", "Appareils", "Valeur de vente", ...(withPurchase ? ["Valeur d'achat", "Marge"] : [])];
  sheet.blocks.push({
    title: "Résumé",
    tables: [
      {
        head: summaryHead,
        rows: groups.flatMap((group) => [
          [group.title.toUpperCase(), ...figures(group.parts.flatMap((part) => part.lines))],
          ...group.parts.map((part) => [`    ${part.title}`, ...figures(part.lines)]),
        ]),
        foot: ["Total", ...figures(lines)],
        numeric: summaryHead.map((_, index) => index).slice(1),
      },
    ],
    notes: withPurchase && all.unknown > 0 ? [`${plural(all.unknown, "variante")} sans prix d'achat : leur achat et leur marge ne sont pas comptés.`] : [],
    empty: null,
  });

  // Le détail : une ligne par variante. Achat : le prix d'UN appareil ; Marge : ce que rapporte tout le stock de la variante.
  const head = ["Produit", "Caractéristiques", "État", "Garantie", "Réf.", "Prix", "Stock", "Valeur", ...(withPurchase ? ["Achat", "Marge"] : [])];
  const numeric = [5, 6, 7, ...(withPurchase ? [8, 9] : [])];
  // Les mêmes largeurs partout (en % de la page) : tous les tableaux s'alignent.
  const widths = withPurchase ? [14, 13, 17, 7, 9, 8, 5, 9, 9, 9] : [16, 16, 24, 9, 10, 9, 6, 10];
  const row = ({ product, variant }: Line) => [
    product.name,
    optionsText(variant),
    [conditionText(variant), ...stateDetails(variant)].join("\n"),
    warrantyText(variant),
    variant.reference,
    formatPrice(variant.price),
    String(variant.stock),
    formatPrice(variant.price * variant.stock),
    ...(withPurchase ? (variant.purchasePrice == null ? ["—", "—"] : [formatPrice(variant.purchasePrice), formatPrice((variant.price - variant.purchasePrice) * variant.stock)]) : []),
  ];
  const foot = (label: string, part: Line[]) => {
    const totals = totalsOf(part);
    return [label, "", "", "", "", "", String(totals.units), formatPrice(totals.sale), ...(withPurchase ? ["", totals.unknown === totals.variants ? "—" : formatPrice(totals.margin)] : [])];
  };
  for (const group of groups) {
    const tables: SheetTable[] = group.parts.map((part) => ({ title: part.title, head, rows: part.lines.map(row), foot: foot("Sous-total", part.lines), numeric, widths }));
    sheet.blocks.push({ title: `${LEVEL_LABELS[level]} : ${group.title}`, tables, notes: [], empty: null });
  }
  return sheet;
}
