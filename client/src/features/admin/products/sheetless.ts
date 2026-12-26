import type { DeviceModel } from "@/features/admin/api/catalogApi";
import { tierOf } from "@/features/shop/modelTier";

export type Shelf = { categoryId: number | null; brandId: number | null; seriesId: number | null; q: string };

// Les modèles du Catalogue qui n'ont pas encore de fiche (26/12, demande de Mehdi : « tous les modèles, même à 0 variante »),
// dans le rayon ouvert : par marque, du meilleur au plus simple. Un modèle hors série n'a pas de rayon : il se voit partout
// tant qu'aucun rayon n'est choisi.
export function modelsWithoutSheet(models: DeviceModel[], { categoryId, brandId, seriesId, q }: Shelf): DeviceModel[] {
  const words = q.trim().toLowerCase();
  return models
    .filter((model) => model.products === 0)
    .filter((model) => (categoryId === null || model.categoryId === categoryId) && (brandId === null || model.brandId === brandId) && (seriesId === null || model.seriesId === seriesId))
    .filter((model) => `${model.brand} ${model.name}`.toLowerCase().includes(words))
    .sort((a, b) => a.brand.localeCompare(b.brand, "fr") || tierOf(b.name) - tierOf(a.name) || b.name.localeCompare(a.name, "fr", { numeric: true }));
}

// La création de sa fiche, avec son rayon déjà rempli quand il en a un.
export const newSheetHref = ({ id, name, categoryId, brandId }: DeviceModel) =>
  `/admin/produits/nouveau?modele=${id}${categoryId && brandId ? `&categorie=${categoryId}&marque=${brandId}` : ""}&nom=${encodeURIComponent(name)}`;
