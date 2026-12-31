import type { Metadata } from "next";
import { Suspense } from "react";
import HomeCategories from "@/features/categories/HomeCategories";
import { SectionLoading } from "@/features/home/HomeSections";
import CartPageView from "@/features/cart/CartPageView";

export const metadata: Metadata = { title: "Mon panier" };

// La page du panier (01/12, demande du patron) : elle remplace l'ancienne fenêtre du 06/11. Tout est dans CartPageView
// (le panier vit dans le navigateur).
export default function CartPage() {
  return (
    <CartPageView
      shelves={
        <Suspense fallback={<SectionLoading label="Chargement des catégories…" />}>
          <HomeCategories />
        </Suspense>
      }
    />
  );
}
