// Les liens de la navigation principale, partagés par l'en-tête et le menu mobile.
// `key` sert à savoir quel lien souligner.
export const NAV_LINKS = [
  { key: "accueil", href: "/", label: "Accueil" },
  { key: "boutique", href: "/boutique", label: "Boutique" },
  { key: "suivi", href: "/suivi", label: "Suivi" },
  { key: "conditions", href: "/conditions-generales-de-vente", label: "Conditions générales de vente" },
  { key: "mentions", href: "/mentions-legales", label: "Mentions légales" },
] as const;

export type NavKey = (typeof NAV_LINKS)[number]["key"];

// Les cinq boutons de la barre du bas sur téléphone (01/12). Le panier a sa page (/panier). La recherche est dans
// l'en-tête (SeriesSearch).
export const BOTTOM_NAV = [
  { key: "accueil", href: "/", label: "Accueil" },
  { key: "boutique", href: "/boutique", label: "Boutique" },
  { key: "suivi", href: "/suivi", label: "Suivi" },
  { key: "compte", href: "/compte", label: "Compte" },
  { key: "panier", href: "/panier", label: "Panier" },
] as const;

export type BottomNavKey = (typeof BOTTOM_NAV)[number]["key"];

// L'accueil. Sur Vercel, quand sa page gardée en cache est refaite, le serveur donne « /index » comme adresse et le navigateur
// « / » (04/12). React ne corrige pas un attribut différent à l'hydratation : le disque de la barre du bas restait caché.
const isHome = (pathname: string) => pathname === "/" || pathname === "/index";

// Le bouton de la barre du bas à allumer. Les fiches produit et la page de recherche (/produits) font partie de la
// Boutique, comme pour le menu du haut.
export function activeBottomKey(pathname: string): BottomNavKey | null {
  if (isHome(pathname)) {
    return "accueil";
  }
  if (pathname.startsWith("/panier")) {
    return "panier";
  }
  if (pathname.startsWith("/boutique") || pathname.startsWith("/produits")) {
    return "boutique";
  }
  if (pathname.startsWith("/suivi")) {
    return "suivi";
  }
  if (pathname.startsWith("/compte") || pathname === "/connexion" || pathname === "/inscription") {
    return "compte";
  }
  return null;
}

// Le lien de la page en cours.
export function activeNavKey(pathname: string): NavKey | null {
  if (isHome(pathname)) {
    return "accueil";
  }
  // Le parcours guidé et les fiches produit font partie de la Boutique.
  if (pathname.startsWith("/boutique") || pathname.startsWith("/produits")) {
    return "boutique";
  }
  if (pathname.startsWith("/suivi")) {
    return "suivi";
  }
  if (pathname === "/conditions-generales-de-vente") {
    return "conditions";
  }
  if (pathname === "/mentions-legales") {
    return "mentions";
  }
  return null;
}
