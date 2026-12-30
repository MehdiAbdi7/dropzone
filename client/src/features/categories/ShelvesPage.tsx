import type { ReactNode } from "react";
import PageTitle from "@/components/ui/PageTitle";
import RisingSubtitle from "@/features/home/RisingSubtitle";
import type { JourneyCondition } from "@/features/shop/journey";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import type { Category } from "@/types/api";
import CategoryGrid from "./CategoryGrid";
import ShopSearch from "./ShopSearch";

// Le choix du rayon (refonte « Rayons », 12/12) : titre et recherche au centre, les rayons en mosaïque, la ligne de confiance dessous.
// La Boutique et « Nos occasions » (26/12) : `condition` suit le client jusqu'à la page du rayon.
export default function ShelvesPage({
  title,
  text,
  categories,
  condition,
  empty,
  children,
}: {
  title: string;
  text: string;
  // `null` : l'API ne répond pas.
  categories: Category[] | null;
  condition?: JourneyCondition;
  // Rien en vente.
  empty: ReactNode;
  // La ligne de confiance.
  children: ReactNode;
}) {
  return (
    <ShopBackdrop top>
      <div className="container-page space-y-4 py-4 lg:space-y-6 lg:py-8">
        <header className="flex flex-col items-center gap-3 text-center max-sm:pt-6">
          <div className="space-y-1">
            <PageTitle title={title} />
            <RisingSubtitle className="hidden text-ink-muted sm:block" text={text} />
          </div>
          <ShopSearch className="neon-box w-full sm:w-[28rem]" placeholder="Chercher un modèle, ex. iPhone 15" condition={condition} />
        </header>
        {!categories ? (
          <p role="alert" className="card p-6">
            La boutique ne répond pas pour le moment. Rechargez la page dans
            quelques secondes.
          </p>
        ) : categories.length === 0 ? (
          <p className="card p-6">{empty}</p>
        ) : (
          <CategoryGrid categories={categories} condition={condition} />
        )}
        <p className="text-center text-xs text-ink-muted sm:text-sm">{children}</p>
      </div>
    </ShopBackdrop>
  );
}
