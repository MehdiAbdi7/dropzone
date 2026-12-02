import BottomNav from "@/components/layout/BottomNav";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { Suspense } from "react";
import CartBar from "@/features/cart/CartBar";
import ShopMemoryTracker from "@/features/shop/ShopMemoryTracker";

// Le cadre des pages publiques : en-tête, contenu, pied de page, la barre du panier
// (05/11) toujours visible en bas, sauf sur la commande, et sur téléphone la barre de navigation (01/12).
// Elles viennent après le pied de page : leur place réservée laisse le bas de la page lisible.
export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Header />
      {/* Note la page de la boutique en cours pour le lien « Boutique » ; dans son <Suspense> car il lit l'adresse (useSearchParams). */}
      <Suspense fallback={null}>
        <ShopMemoryTracker />
      </Suspense>
      <main id="contenu" className="flex-1 hero-glow">
        {children}
      </main>
      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}
