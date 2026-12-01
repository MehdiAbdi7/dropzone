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

// Les cinq boutons de la barre du bas sur téléphone (01/12). Le bouton du milieu, rond et surélevé, est la Boutique.
export const BOTTOM_NAV = [
  { key: "accueil", href: "/", label: "Accueil" },
  // « ?q= » vide : sans lui, /produits renvoie vers la Boutique (catalogRedirect) et le bouton ne mènerait pas à la recherche.
  { key: "recherche", href: "/produits?q=", label: "Recherche" },
  { key: "boutique", href: "/boutique", label: "Boutique" },
  { key: "suivi", href: "/suivi", label: "Suivi" },
  { key: "compte", href: "/compte", label: "Compte" },
] as const;

export type BottomNavKey = (typeof BOTTOM_NAV)[number]["key"];

// Le bouton de la barre du bas à allumer. /produits seul est la page de recherche ; une fiche (/produits/iphone-15)
// fait partie de la Boutique, comme pour le menu du haut.
export function activeBottomKey(pathname: string): BottomNavKey | null {
  if (pathname === "/") {
    return "accueil";
  }
  if (pathname === "/produits") {
    return "recherche";
  }
  if (pathname.startsWith("/boutique") || pathname.startsWith("/produits/")) {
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
  if (pathname === "/") {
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
