// L'événement `close` d'une fenêtre <dialog> : React le fait remonter dans l'arbre des composants, donc une
// fenêtre ouverte DANS une autre (le Détail depuis la recherche de produit) fermerait aussi sa fenêtre
// parente. Une fenêtre ne réagit qu'à sa propre fermeture : l'événement doit être arrivé sur elle-même.
export function isOwnCloseEvent(event: { target: unknown; currentTarget: unknown }): boolean {
  return event.target === event.currentTarget;
}

// Le point touché est-il à côté de la fenêtre ? Le fond assombri appartient au <dialog> : la cible ne suffit pas, sa marge intérieure
// la porte aussi.
export function isOutside({ left, right, top, bottom }: { left: number; right: number; top: number; bottom: number }, { x, y }: { x: number; y: number }): boolean {
  return x < left || x > right || y < top || y > bottom;
}
