// Le rayon ouvert sur la page « Produits » : une catégorie, puis éventuellement une marque (ou un type d'accessoires),
// puis une série (appareils) ou une marque d'accessoires. Il vit dans l'adresse.
export type Selection = { category: string; brand: number | null; series: number | null; maker: number | null };

export const ALL: Selection = { category: "", brand: null, series: null, maker: null };

// Le niveau au-dessus, pour le bouton « Retour » ; rien au premier niveau.
export function levelUp(selection: Selection): Selection | null {
  if (selection.series || selection.maker) return { ...selection, series: null, maker: null };
  if (selection.brand) return { ...selection, brand: null };
  return selection.category ? ALL : null;
}

export const readSelection = (params: { get: (key: string) => string | null }): Selection => ({
  category: params.get("categorie") ?? "",
  brand: Number(params.get("marque")) || null,
  series: Number(params.get("serie")) || null,
  maker: Number(params.get("fabricant")) || null,
});

export const selectionParams = ({ category, brand, series, maker }: Selection) => ({
  categorie: category,
  marque: brand ?? "",
  serie: series ?? "",
  fabricant: maker ?? "",
});

export const selectionHref = (selection: Selection): string => {
  const query = new URLSearchParams(
    Object.entries(selectionParams(selection))
      .filter(([, value]) => value)
      .map(([key, value]) => [key, String(value)]),
  ).toString();
  return query ? `/admin/produits?${query}` : "/admin/produits";
};

const count = (total: number, word: string) => `${total} ${word}${total > 1 ? "s" : ""}`;

// Un rayon ne se supprime que vide : la raison du refus, ou rien quand on peut. `products` absent : pas encore compté.
export function blockedBy(contents: { products?: number; series?: number }): string | null {
  if (contents.products === undefined) return "Vérification…";
  if (contents.products > 0) return `${count(contents.products, "produit")} dedans`;
  if (contents.series) return `${count(contents.series, "série")} dedans`;
  return null;
}
