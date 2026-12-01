// La recherche de séries de l'en-tête (01/12), sans React : on tape « iphone », la liste propose les séries
// (« iPhone 18 », « iPhone 17 »…), un clic mène à la page des modèles de la série.
import { normalize } from "@/features/admin/products/choiceSearch";
import type { BrandSeries, Category } from "@/types/api";

export type SeriesEntry = {
  name: string;
  brand: string;
  category: string;
  // Le slug de la catégorie : une page de catégorie ne cherche que dans ses séries.
  categorySlug: string;
  // La page des modèles de la série : /boutique/smartphones/apple/iphone-18.
  href: string;
  // Les modèles de la série : « iphone 18 pro » trouve la série « iPhone 18 ».
  models: string[];
};

// Les séries d'une catégorie (toutes marques), à plat.
export function seriesEntries(category: Pick<Category, "name" | "slug">, brands: BrandSeries[]): SeriesEntry[] {
  return brands.flatMap(({ brand, series }) =>
    series.map((item) => ({
      name: item.name,
      brand: brand.name,
      category: category.name,
      categorySlug: category.slug,
      href: `/boutique/${encodeURIComponent(category.slug)}/${encodeURIComponent(brand.slug)}/${encodeURIComponent(item.slug)}`,
      models: item.models,
    })),
  );
}

// Les séries dont le nom, la marque ou un modèle contient chaque mot tapé (sans accents ni casse). Celles dont le nom
// commence par la recherche passent d'abord, puis celles dont le nom la contient, puis celles trouvées par un modèle.
// Rien de tapé : aucune proposition.
export function matchSeries(entries: SeriesEntry[], query: string, limit = 6, categorySlug?: string): SeriesEntry[] {
  const wanted = normalize(query);
  if (!wanted) {
    return [];
  }
  const words = wanted.split(" ");
  const ranked: { entry: SeriesEntry; rank: number }[] = [];
  for (const entry of entries) {
    if (categorySlug && entry.categorySlug !== categorySlug) {
      continue;
    }
    const name = normalize(entry.name);
    const text = normalize(`${entry.brand} ${entry.name} ${entry.models.join(" ")}`);
    if (!words.every((word) => text.includes(word))) {
      continue;
    }
    ranked.push({ entry, rank: name.startsWith(wanted) ? 0 : words.every((word) => name.includes(word)) ? 1 : 2 });
  }
  // Le tri est stable : à rang égal, l'ordre de la boutique est gardé.
  return ranked
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((item) => item.entry);
}
