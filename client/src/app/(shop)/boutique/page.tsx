import type { Metadata } from "next";
import ShelvesPage from "@/features/categories/ShelvesPage";
import { publicFetch } from "@/lib/publicFetch";
import type { Category } from "@/types/api";

export const metadata: Metadata = { title: "Boutique" };

// `/boutique` : les catégories seules (refonte du 12/11, décision de Mehdi). Avant, la page
// redirigeait vers la catégorie la plus fournie ; maintenant on choisit d'abord la catégorie,
// puis la marque et la série sur la page de la catégorie.
// 30/11 : plus de fil d'Ariane (il répétait « Boutique » juste au-dessus du titre), la consigne parle au client en « vous » comme le
// reste du site, et le fond reprend les traits de néon des pages du parcours (ShopBackdrop), discrets, dans les marges.
export default async function ShopPage() {
  return (
    <ShelvesPage
      title="Boutique"
      text="Choisissez un rayon, ou cherchez directement votre modèle."
      categories={await publicFetch<Category[]>("/categories")}
      empty="Aucun produit en vente pour le moment. Revenez bientôt."
    >
      Neuf scellé ou occasion testée · Livraison dans les 69 wilayas · Paiement à la livraison
    </ShelvesPage>
  );
}
