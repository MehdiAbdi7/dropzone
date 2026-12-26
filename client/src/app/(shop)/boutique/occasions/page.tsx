import type { Metadata } from "next";
import Link from "next/link";
import ShelvesPage from "@/features/categories/ShelvesPage";
import { readDeals } from "@/features/shop/readShelf";
import { publicFetch } from "@/lib/publicFetch";
import type { Category } from "@/types/api";

export const metadata: Metadata = { title: "Nos occasions" };

// « Voir les occasions », sur l'accueil, menait à la Boutique : l'état se perdait, et le client retombait sur le neuf et les modèles
// épuisés (26/12, remarque de Mehdi). Ici, les rayons qui ont des occasions, avec leurs vrais nombres ; « Occasion » reste choisi ensuite.
export default async function DealsPage() {
  const categories = await publicFetch<Category[]>("/categories");
  const all = (
    <Link href="/boutique" className="font-semibold text-blue-ink underline underline-offset-4">
      Voir toute la boutique
    </Link>
  );
  return (
    <ShelvesPage
      title="Nos occasions"
      text="Testées et décrites pièce par pièce. Choisissez un rayon, ou cherchez votre modèle."
      categories={categories && (await readDeals(categories))}
      condition="refurbished"
      empty="Aucune occasion en stock pour le moment. Revenez bientôt."
    >
      Paiement à la livraison · 69 wilayas · {all}
    </ShelvesPage>
  );
}
