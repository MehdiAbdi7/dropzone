import BottomNav from "@/components/layout/BottomNav";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import PageRestart from "@/components/layout/PageRestart";
import ClickWave from "@/components/ui/ClickWave";
import { Suspense } from "react";
import CartBar from "@/features/cart/CartBar";
import ShopMemoryTracker from "@/features/shop/ShopMemoryTracker";

// Le cadre des pages publiques : en-tête, contenu, pied de page, la barre du panier sur
// ordinateur (sauf sur la commande et le panier), et sur téléphone la barre de navigation (01/12).
// Elles viennent après le pied de page : leur place réservée laisse le bas de la page lisible.
export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Header />
      {/* Note la page de la boutique en cours pour le lien « Boutique » ; dans son <Suspense> car il lit l'adresse (useSearchParams). */}
      <Suspense fallback={null}>
        <ShopMemoryTracker />
      </Suspense>
      {/* `-mt-header pt-header` : le fond passe derrière la capsule de l'en-tête, sans bande noire ; sur ordinateur la page remplit
          l'écran, le pied de page n'apparaît qu'en défilant (03/12). */}
      <main id="contenu" className="neon-plain -mt-header flex-1 pt-header lg:min-h-svh">
        <PageRestart>{children}</PageRestart>
      </main>
      <Footer />
      <CartBar />
      <BottomNav />
      <ClickWave />
    </>
  );
}
