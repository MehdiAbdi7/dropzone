import type { SheetProduct, SheetVariant } from "@/features/admin/api/catalogSheetApi";
import type { Sheet, SheetBlock, SheetTable } from "@/features/admin/history/historySheet";
import { formatDate, formatPrice } from "@/lib/format";
import { secondLevel, thirdLevel } from "./catalogPrint";

// Le contenu de la feuille du catalogue (07/12), sans mise en forme : le même modèle `Sheet` que l'Historique, donc la même
// feuille imprimée et le même PDF. Un bloc par catégorie ; dans chacun, un tableau par marque et série, une ligne par
// variante, un sous-total ; à la fin le total général par catégorie. Le prix d'achat n'y est que si `showPurchase`.

const byName = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true });
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

// L'état d'une variante sur plusieurs lignes : « Occasion, grade 2, batterie 89 % », la boîte, puis ce qu'il faut savoir.
function stateText(variant: SheetVariant): string {
  const head = variant.condition === "new" ? "Neuf" : ["Occasion", variant.grade !== null ? `grade ${variant.grade}` : null, variant.batteryHealth !== null ? `batterie ${variant.batteryHealth} %` : null].filter(Boolean).join(", ");
  const lines = [
    head,
    variant.withBox === true ? "avec boîte" : variant.withBox === false ? "sans boîte" : null,
    variant.replacedParts.length > 0 ? `Pièces changées : ${variant.replacedParts.join(", ")}` : null,
    variant.defects.length > 0 ? `Défauts : ${variant.defects.join(", ")}` : null,
    variant.limitations.length > 0 ? `Limitations : ${variant.limitations.join(", ")}` : null,
    variant.details,
  ];
  return lines.filter((line): line is string => Boolean(line)).join("\n");
}

const warrantyText = (variant: SheetVariant) => [variant.warrantyMonths !== null ? `${variant.warrantyMonths} mois` : "—", variant.origin].filter(Boolean).join("\n");
const optionsText = (variant: SheetVariant) => (Object.keys(variant.options).length > 0 ? Object.values(variant.options).join(", ") : "—");

// Ce que valent des variantes : stock, valeur de vente, et pour celles dont le prix d'achat est connu, valeur d'achat et marge.
function totalsOf(variants: SheetVariant[]) {
  const known = variants.filter((variant) => variant.purchasePrice !== null);
  return {
    stock: sum(variants.map((variant) => variant.stock)),
    sale: sum(variants.map((variant) => variant.price * variant.stock)),
    cost: sum(known.map((variant) => (variant.purchasePrice as number) * variant.stock)),
    margin: sum(known.map((variant) => (variant.price - (variant.purchasePrice as number)) * variant.stock)),
    unknown: variants.length - known.length,
  };
}

export function catalogSheet({ products, subtitle, showPurchase }: { products: SheetProduct[]; subtitle: string; showPurchase: boolean }): Sheet {
  const sheet = (blocks: SheetBlock[]): Sheet => ({ title: "Catalogue", subtitle, filters: null, printedAt: formatDate(new Date().toISOString()), notes: [], blocks });
  if (products.length === 0) return sheet([{ title: "Catalogue", tables: [], notes: [], empty: "Aucun produit choisi." }]);

  const head = ["Modèle", "Variante", "État", "Garantie", "Réf.", "Stock", "Prix", "Valeur", ...(showPurchase ? ["Achat"] : [])];
  const numeric = [5, 6, 7, ...(showPurchase ? [8] : [])];

  function tableFor(title: string, items: SheetProduct[]): SheetTable {
    const rows = items.flatMap((item) =>
      item.variants.length === 0
        ? [[item.name, "aucune variante", "", "", "", "", "", "", ...(showPurchase ? [""] : [])]]
        : item.variants.map((variant, index) => [
            index === 0 ? item.name : "",
            optionsText(variant),
            stateText(variant),
            warrantyText(variant),
            variant.reference ?? variant.sku,
            String(variant.stock),
            formatPrice(variant.price),
            formatPrice(variant.price * variant.stock),
            ...(showPurchase ? [variant.purchasePrice === null ? "—" : formatPrice(variant.purchasePrice)] : []),
          ]),
    );
    const totals = totalsOf(items.flatMap((item) => item.variants));
    return {
      title,
      head,
      rows,
      foot: ["Sous-total", "", "", "", "", String(totals.stock), "", formatPrice(totals.sale), ...(showPurchase ? [formatPrice(totals.cost)] : [])],
      numeric,
    };
  }

  // Les catégories, puis dans chacune les tableaux « marque · série ».
  const categories = [...new Set(products.map((product) => product.category.name))].sort(byName);
  const blocks: SheetBlock[] = categories.map((category) => {
    const inCategory = products.filter((product) => product.category.name === category);
    const groups = new Map<string, SheetProduct[]>();
    for (const product of inCategory) {
      const title = `${secondLevel(product)} · ${thirdLevel(product)}`;
      groups.set(title, [...(groups.get(title) ?? []), product]);
    }
    const tables = [...groups.entries()].sort(([a], [b]) => byName(a, b)).map(([title, items]) => tableFor(title, [...items].sort((a, b) => byName(a.name, b.name))));
    return { title: category, tables, notes: [], empty: null };
  });

  // Le total général : une ligne par catégorie, puis le total.
  const totalHead = ["Catégorie", "Produits", "Variantes", "Stock", "Valeur de vente", ...(showPurchase ? ["Valeur d'achat", "Marge"] : [])];
  const line = (label: string, items: SheetProduct[]) => {
    const variants = items.flatMap((item) => item.variants);
    const totals = totalsOf(variants);
    return [label, String(items.length), String(variants.length), String(totals.stock), formatPrice(totals.sale), ...(showPurchase ? [formatPrice(totals.cost), formatPrice(totals.margin)] : [])];
  };
  const allVariants = products.flatMap((product) => product.variants);
  const unknown = totalsOf(allVariants).unknown;
  blocks.push({
    title: "Total général",
    tables: [
      {
        head: totalHead,
        rows: categories.map((category) => line(category, products.filter((product) => product.category.name === category))),
        foot: line("Total", products),
        numeric: totalHead.map((_, index) => index).slice(1),
        bold: [],
      },
    ],
    notes: showPurchase && unknown > 0 ? [`${unknown} variante${unknown > 1 ? "s" : ""} sans prix d'achat : ${unknown > 1 ? "elles n'entrent" : "elle n'entre"} ni dans la valeur d'achat ni dans la marge.`] : [],
    empty: null,
  });
  return sheet(blocks);
}
