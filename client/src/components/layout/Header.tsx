import Link from "next/link";
import { Suspense } from "react";
import CartLink from "@/features/cart/CartLink";
import LastOrderLink from "@/features/orders/LastOrderLink";
import Logo from "@/components/ui/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { UserIcon } from "@/components/ui/icons";
import HeaderNav from "./HeaderNav";
import NavLinks from "./NavLinks";
import SeriesSearch from "./SeriesSearch";

// L'en-tête : une capsule qui flotte (03/12), avec le cadre et le décor néon des cartes du site, dans les deux thèmes.
// Un Server Component :
// seuls la navigation (qui lit l'adresse), la recherche, le panier et le thème sont des composants client.
// Sur téléphone (01/12) : le logo, la loupe (elle ouvre une fenêtre avec la recherche de séries) et le thème. Le panier,
// le compte, la boutique et le suivi sont dans la barre du bas (BottomNav) ; sur ordinateur, la navigation, le compte
// et le panier restent ici.
export default function Header() {
  return (
    // sticky : l'en-tête reste visible en haut pendant le défilement (demande de Mehdi du 05/11). Sa hauteur,
    // `header` (theme.css), est aussi celle que le hero de l'accueil laisse sous elle. La capsule est positionnée (`relative`) : la
    // fenêtre de la recherche se place juste dessous.
    // Sur téléphone et tablette debout, la capsule est collée au bord du haut et sur les côtés (29/12, demande de Mehdi) : décollée, la
    // page se voyait passer au-dessus d'elle en défilant. Sa hauteur ne change pas, l'écart est passé dessous.
    // Arrondie et bordée tout autour (31/12) : `site-header` cache la page derrière ses coins du haut.
    <header data-restart className="site-header sticky top-0 z-30 h-header max-lg:pb-2 lg:pt-2">
      {/* Plus large que le contenu (container-page, 1200 px) : l'en-tête dépasse la capsule des garanties (03/12). */}
      <div className="mx-auto h-full w-full max-w-[90rem] lg:px-6">
        <div className="card card-edge neon-deco neon-plain site-nav flex h-full items-center gap-2 px-4 lg:gap-3 lg:px-4 xl:gap-6 xl:px-8">
          {/* La place du bouton « Retour » d'une fiche, à gauche du logo, quand sa barre d'étape est sortie de l'écran (JourneyBar). */}
          <span id="header-back" className="contents" />
          <Logo />

          <nav aria-label="Navigation principale" className="mx-auto hidden lg:block">
            {/* Le serveur affiche les liens sans lien actif ; le client le souligne. */}
            <Suspense fallback={<NavLinks />}>
              <HeaderNav />
            </Suspense>
          </nav>

          <div className="ml-auto flex items-center gap-0.5 lg:ml-0">
            <SeriesSearch />
            <LastOrderLink />
            <Link href="/compte" className="icon-btn hidden lg:inline-grid" aria-label="Mon compte">
              <UserIcon />
            </Link>
            <CartLink className="hidden lg:inline-grid" />
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
