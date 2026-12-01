import Link from "next/link";
import { Suspense } from "react";
import CartLink from "@/features/cart/CartLink";
import Logo from "@/components/ui/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { UserIcon } from "@/components/ui/icons";
import HeaderNav from "./HeaderNav";
import NavLinks from "./NavLinks";
import SeriesSearch from "./SeriesSearch";

// L'en-tête, sombre dans les deux thèmes (bloc de marque). Un Server Component :
// seuls la navigation (qui lit l'adresse), la recherche, le panier et le thème sont des composants client.
// Sur téléphone (01/12) : le logo, la loupe (elle ouvre une fenêtre avec la recherche de séries) et le thème. Le panier,
// le compte, la boutique et le suivi sont dans la barre du bas (BottomNav) ; sur ordinateur, la navigation, le compte
// et le panier restent ici.
export default function Header() {
  return (
    // sticky : l'en-tête reste visible en haut pendant le défilement (demande de Mehdi du
    // 05/11). Il reste positionné, donc la fenêtre de la recherche se place toujours dessous.
    <header className="sticky top-0 z-30 border-b border-line bg-surface shadow-[var(--card-shadow)]">
      <div className="container-page flex min-h-16 items-center gap-2 py-2 lg:gap-6">
        <Logo />

        <nav aria-label="Navigation principale" className="mx-auto hidden lg:block">
          {/* Le serveur affiche les liens sans lien actif ; le client le souligne. */}
          <Suspense fallback={<NavLinks />}>
            <HeaderNav />
          </Suspense>
        </nav>

        <div className="ml-auto flex items-center gap-0.5 lg:ml-0">
          <SeriesSearch />
          <Link href="/compte" className="icon-btn hidden lg:inline-grid" aria-label="Mon compte">
            <UserIcon />
          </Link>
          <CartLink className="hidden lg:inline-grid" />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
