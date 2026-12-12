import type { Metadata } from "next";
import CategoryGrid from "@/features/categories/CategoryGrid";
import ShopSearch from "@/features/categories/ShopSearch";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import { publicFetch } from "@/lib/publicFetch";
import type { Category } from "@/types/api";

export const metadata: Metadata = { title: "Boutique" };

// `/boutique` : les catégories seules (refonte du 12/11, décision de Mehdi). Avant, la page
// redirigeait vers la catégorie la plus fournie ; maintenant on choisit d'abord la catégorie,
// puis la marque et la série sur la page de la catégorie.
// 30/11 : plus de fil d'Ariane (il répétait « Boutique » juste au-dessus du titre), la consigne parle au client en « vous » comme le
// reste du site, et le fond reprend les traits de néon des pages du parcours (ShopBackdrop), discrets, dans les marges.
export default async function ShopPage() {
  const categories = await publicFetch<Category[]>("/categories");

  return (
    <ShopBackdrop contentMax={1200}>
      {/* Sur ordinateur (12/12), le bloc est au milieu de l'écran : en haut, il laissait la moitié basse vide. */}
      <div className="container-page space-y-6 py-8 lg:flex lg:min-h-[calc(100svh-var(--spacing-header))] lg:flex-col lg:justify-center">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl">Boutique</h1>
            <p className="text-ink-muted">
              Choisissez une catégorie pour voir les marques et les modèles.
            </p>
          </div>
          <ShopSearch />
        </header>
        {!categories ? (
          <p role="alert" className="card p-6">
            La boutique ne répond pas pour le moment. Rechargez la page dans
            quelques secondes.
          </p>
        ) : categories.length === 0 ? (
          <p className="card p-6">
            Aucun produit en vente pour le moment. Revenez bientôt.
          </p>
        ) : (
          <CategoryGrid categories={categories} />
        )}
      </div>
    </ShopBackdrop>
  );
}
