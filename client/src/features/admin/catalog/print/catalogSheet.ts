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
  const head = variant.condition === "new" ? "Neuf" : ["Occasion", variant.grade !== null ? `note ${variant.grade}/10` : null, variant.batteryHealth !== null ? `batterie ${variant.batteryHealth} %` : null].filter(Boolean).join(", ");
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
    knownCount: known.length,
    // La vente des variantes qui ont un prix d'achat : la seule base sur laquelle l'achat et la marge sont justes.
    knownSale: sum(known.map((variant) => variant.price * variant.stock)),
    // La vente des variantes sans prix d'achat : elle est dans la valeur de vente mais pas dans la marge.
    unknownSale: sum(variants.filter((variant) => variant.purchasePrice === null).map((variant) => variant.price * variant.stock)),
  };
}

export function catalogSheet({ products, subtitle, showPurchase }: { products: SheetProduct[]; subtitle: string; showPurchase: boolean }): Sheet {
  const sheet = (blocks: SheetBlock[]): Sheet => ({ title: "Catalogue", subtitle, filters: null, printedAt: formatDate(new Date().toISOString()), notes: [], blocks });
  if (products.length === 0) return sheet([{ title: "Catalogue", tables: [], notes: [], empty: "Aucun produit choisi." }]);

  const head = ["Modèle", "Variante", "État", "Garantie", "Réf.", "Stock", "Prix", "Valeur", ...(showPurchase ? ["Achat", "Marge"] : [])];
  const numeric = [5, 6, 7, ...(showPurchase ? [8, 9] : [])];
  // Les mêmes largeurs pour tous les tableaux (en % de la page), pour qu'ils s'alignent exactement.
  const widths = showPurchase ? [13, 15, 20, 8, 10, 5, 7.5, 7.5, 7, 7] : [16, 18, 24, 9, 12, 6, 7.5, 7.5];

  function tableFor(title: string, items: SheetProduct[]): SheetTable {
    const rows = items.flatMap((item) =>
      item.variants.length === 0
        ? [[item.name, "aucune variante", "", "", "", "", "", "", ...(showPurchase ? ["", ""] : [])]]
        : item.variants.map((variant, index) => [
            index === 0 ? item.name : "",
            optionsText(variant),
            stateText(variant),
            warrantyText(variant),
            variant.reference ?? variant.sku,
            String(variant.stock),
            formatPrice(variant.price),
            formatPrice(variant.price * variant.stock),
            // Achat : le prix d'achat d'UN appareil ; Marge : ce que rapporte tout le stock de la variante.
            ...(showPurchase
              ? variant.purchasePrice === null
                ? ["—", "—"]
                : [formatPrice(variant.purchasePrice), formatPrice((variant.price - variant.purchasePrice) * variant.stock)]
              : []),
          ]),
    );
    const totals = totalsOf(items.flatMap((item) => item.variants));
    return {
      title,
      head,
      rows,
      foot: ["Sous-total", "", "", "", "", String(totals.stock), "", formatPrice(totals.sale), ...(showPurchase ? ["", formatPrice(totals.margin)] : [])],
      numeric,
      widths,
    };
  }

  // Neuf et occasion ne se mélangent jamais (07/12) : un produit se coupe en deux, ses variantes neuves d'un côté, ses
  // occasions de l'autre. Un produit sans variante reste dans les neufs, pour qu'il ne disparaisse pas.
  const KINDS = [
    { label: "Neufs", keep: (variant: SheetVariant) => variant.condition === "new" },
    { label: "Occasions", keep: (variant: SheetVariant) => variant.condition !== "new" },
  ];
  const ofKind = (items: SheetProduct[], index: number) =>
    items.flatMap((item) => {
      const variants = item.variants.filter(KINDS[index].keep);
      return variants.length > 0 || (index === 0 && item.variants.length === 0) ? [{ ...item, variants }] : [];
    });

  // Les catégories ; dans chacune, une série après l'autre, et pour chaque série un tableau des neufs puis un tableau des occasions.
  const categories = [...new Set(products.map((product) => product.category.name))].sort(byName);
  const blocks: SheetBlock[] = categories.map((category) => {
    const inCategory = products.filter((product) => product.category.name === category);
    const groups = new Map<string, SheetProduct[]>();
    for (const product of inCategory) {
      const title = `${secondLevel(product)} · ${thirdLevel(product)}`;
      groups.set(title, [...(groups.get(title) ?? []), product]);
    }
    const tables = [...groups.entries()]
      .sort(([x], [y]) => byName(x, y))
      .flatMap(([title, items]) =>
        KINDS.flatMap((kind, index) => {
          const ofThisKind = ofKind(items, index);
          return ofThisKind.length > 0 ? [tableFor(`${title} · ${kind.label}`, [...ofThisKind].sort((x, y) => byName(x.name, y.name)))] : [];
        }),
      );
    return { title: category, tables, notes: [], empty: null };
  });

  // Le total général : une ligne par catégorie et par état, puis le total. Avec le prix d'achat, tout ce qui touche à l'achat est
  // calculé sur les SEULES variantes qui ont un prix d'achat : trois colonnes (leur vente, leur achat, leur marge) qui se
  // soustraient exactement, plus le nombre de variantes concernées. Les autres ne sont pas dans ces colonnes, et une note le dit.
  const totalHead = [
    "Catégorie",
    "Variantes",
    "Stock",
    "Valeur de vente",
    ...(showPurchase ? ["Avec prix d'achat", "Leur vente", "Leur achat", "Leur marge"] : []),
  ];
  const line = (label: string, items: SheetProduct[]) => {
    const variants = items.flatMap((item) => item.variants);
    const totals = totalsOf(variants);
    return [
      label,
      String(variants.length),
      String(totals.stock),
      formatPrice(totals.sale),
      ...(showPurchase ? [`${totals.knownCount} sur ${variants.length}`, formatPrice(totals.knownSale), formatPrice(totals.cost), formatPrice(totals.margin)] : []),
    ];
  };
  const { unknown, unknownSale } = totalsOf(products.flatMap((product) => product.variants));
  blocks.push({
    title: "Total général",
    tables: [
      {
        head: totalHead,
        rows: categories.flatMap((category) =>
          KINDS.map((kind, index) => [kind.label, ofKind(products.filter((product) => product.category.name === category), index)] as const)
            .filter(([, items]) => items.length > 0)
            .map(([label, items]) => line(`${category} · ${label}`, items)),
        ),
        foot: line("Total", products),
        numeric: totalHead.map((_, index) => index).slice(1),
        bold: [],
      },
    ],
    notes:
      showPurchase && unknown > 0
        ? [
            `Les colonnes « Leur vente », « Leur achat » et « Leur marge » ne portent que sur les variantes qui ont un prix d'achat (leur vente moins leur achat donne leur marge). ${unknown} variante${unknown > 1 ? "s" : ""} n'en ${unknown > 1 ? "ont" : "a"} pas et ${unknown > 1 ? "sont" : "est"} laissée${unknown > 1 ? "s" : ""} de côté : ${formatPrice(unknownSale)} de valeur de vente sans marge connue.`,
          ]
        : [],
    empty: null,
  });
  return sheet(blocks);
}
