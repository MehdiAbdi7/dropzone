import type { Metadata } from "next";
import PageTitle from "@/components/ui/PageTitle";
import RisingSubtitle from "@/features/home/RisingSubtitle";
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
    <ShopBackdrop contentMax={1200} top>
      {/* Refonte « Rayons » (12/12) : titre et recherche au centre, les rayons en mosaïque, la ligne de confiance dessous. */}
      <div className="container-page space-y-4 py-4 lg:space-y-6 lg:py-8">
        <header className="flex flex-col items-center gap-3 text-center">
          <div className="space-y-1">
            <PageTitle title="Boutique" />
            <RisingSubtitle className="hidden text-ink-muted sm:block" text="Choisissez un rayon, ou cherchez directement votre modèle." />
          </div>
          <ShopSearch className="w-full sm:w-[28rem]" placeholder="Chercher un modèle, ex. iPhone 15" />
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
        <p className="text-center text-xs text-ink-muted sm:text-sm">
          Neuf scellé ou occasion testée · Livraison dans les 69 wilayas · Paiement à la livraison
        </p>
      </div>
    </ShopBackdrop>
  );
}
