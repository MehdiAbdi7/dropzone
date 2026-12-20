// Le détail d'un stock, rangé comme on le chercherait en rayon (11/12) : le neuf puis l'occasion ; dans chaque état,
// les couleurs de A à Z ; dans chaque couleur, du plus petit stockage au plus grand.
export type StockLine = { id: number; condition: "new" | "refurbished"; options: Record<string, string>; price: number; stock: number };

// « 1 To » est plus grand que « 512 Go » : on compare en Go, pas le texte.
const size = (value: string | undefined) => (value ? parseFloat(value) * (/to|tb/i.test(value) ? 1000 : 1) || 0 : 0);

// Le même calcul que le serveur : un neuf qui reste, sous son seuil (2 quand la fiche n'en dit pas, 0 pour jamais).
export const isLowStock = (variant: { condition: "new" | "refurbished"; stock: number; lowStockAt?: number | null }) =>
  variant.condition === "new" && variant.stock > 0 && variant.stock <= (variant.lowStockAt ?? 2);

// `empty` : garder aussi les variantes à zéro (20/12), la page « Stock » les réapprovisionne.
export function stockGroups<T extends StockLine>(variants: T[], { empty = false } = {}) {
  return (["new", "refurbished"] as const).flatMap((condition) => {
    const lines = variants
      .filter((variant) => variant.condition === condition && (empty || variant.stock > 0))
      .sort((a, b) => size(a.options.Stockage) - size(b.options.Stockage) || a.price - b.price);
    if (lines.length === 0) return [];
    const colors = [...new Set(lines.map((line) => line.options.Couleur ?? ""))].sort((a, b) => a.localeCompare(b, "fr"));
    return [
      {
        condition,
        total: lines.reduce((sum, line) => sum + line.stock, 0),
        colors: colors.map((color) => ({ color, lines: lines.filter((line) => (line.options.Couleur ?? "") === color) })),
      },
    ];
  });
}
