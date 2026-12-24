import type { ReactNode } from "react";

// Les filtres d'une catégorie et ce qu'ils montrent (24/12). En résultats, un bloc général autour des deux, avec son néon et son titre
// en haut (demandes de Mehdi). En vitrine (`title` vide), il s'efface : l'affiche a déjà le sien (shop-filters.css).
export default function ShopLayout({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className={`shop-layout space-y-5 ${title ? "shop-panel" : ""}`}>
      {title ? <span className="neon-tube window-tube" aria-hidden="true" /> : null}
      {title}
      {children}
    </div>
  );
}
