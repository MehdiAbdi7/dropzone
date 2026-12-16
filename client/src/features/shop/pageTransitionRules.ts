// Quand deux adresses du MÊME chemin comptent quand même comme deux pages différentes : l'animation
// de page doit alors jouer (elle ne joue sinon que si le chemin change). Deux cas :
//  - la couleur choisie d'une fiche produit (`?couleur=`), qui change l'affiche entière ;
//  - le type de la page Commandes (`?type=`, 17/11) : c'est une autre liste, pas un filtre. Aujourd'hui
//    seul Retraits y vit (Livraisons a son chemin, les ventes au magasin l'Historique) : la règle
//    garde le même comportement si un onglet s'y ajoute.
// Un simple filtre (l'état d'une commande, le canal de l'historique) n'anime pas.
export function isSwitchWithinPath(current: URL, destination: URL): boolean {
  if (destination.pathname !== current.pathname) return false;
  if (destination.pathname.startsWith("/produits/")) {
    return destination.searchParams.get("couleur") !== current.searchParams.get("couleur");
  }
  // Les onglets de l'Historique (Total, Magasin, Livraisons…, 18/11) : chacun change tous les chiffres de la
  // page, donc une petite animation. Changer la période (jour, mois, date) ne touche pas `type` : pas d'animation.
  if (destination.pathname === "/admin/commandes" || destination.pathname === "/admin/statistiques") {
    return destination.searchParams.get("type") !== current.searchParams.get("type");
  }
  return false;
}

// La durée et le mouvement d'un passage (02/12, « le passage de page en page est parfois un peu lent »). Avant, l'ancienne
// page sortait pendant 420 ms puis la nouvelle entrait pendant 620 ms : environ 1 s pour une page déjà prête. Maintenant
// les deux se croisent dès le premier instant (pas de vide, donc pas de clignotement) et tout tient en un quart de seconde.
// Dans le back-office, un outil de travail : un fondu seul, plus court, sans glissement.
export function pageMotion(path: string): { enterMs: number; exitMs: number; shiftPx: number } {
  const admin = path === "/admin" || path.startsWith("/admin/");
  return admin ? { enterMs: 150, exitMs: 100, shiftPx: 0 } : { enterMs: 220, exitMs: 130, shiftPx: 12 };
}
