"use client";

import type { ReactNode } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import ProductSlides from "./ProductSlides";
import { pagesOf } from "./results";
import { usePerPage } from "./usePerPage";

export const RESULTS_TITLE = "results-title";

// Le début de la liste est passé au-dessus de l'écran (téléphone, ou une fenêtre basse) : un filtre ou une page y ramène.
export function backToResults() {
  const title = document.getElementById(RESULTS_TITLE);
  if (!title) return;
  // Sur téléphone, le bloc des filtres reste collé sous l'en-tête. Sa hauteur change avec les filtres : on la mesure,
  // un nombre écrit dans le CSS finit par cacher le haut des cartes.
  const filters = document.querySelector<HTMLElement>(".shop-panel .filter-capsule");
  const style = filters ? getComputedStyle(filters) : null;
  if (filters && style?.position === "sticky") {
    const hidden = parseFloat(style.top) + filters.offsetHeight + 12 - title.getBoundingClientRect().top;
    if (hidden > 0) window.scrollBy({ top: -hidden, behavior: "instant" });
    return;
  }
  // Rien de collé (ordinateur, téléphone couché) : la marge de l'arrivée (shop-filters.css).
  if (title.getBoundingClientRect().top < parseFloat(getComputedStyle(title).scrollMarginTop) - 1) title.scrollIntoView({ block: "start", behavior: "instant" });
}

// Les résultats d'une recherche de la Boutique (24/12), appareils ou accessoires : où l'on en est, et les produits page par page. Le titre
// n'est écrit que lorsqu'il n'y a rien (demande de Mehdi : le nombre est déjà dans « 1 à 4 sur 62 ») ; un lecteur d'écran le dit toujours.
// La pagination est au-dessus sur ordinateur, sous les produits sur téléphone et tablette (25/12, demande de Mehdi : shop-filters.css).
// `arrows` (les accessoires) : sur ordinateur, une flèche de chaque côté des produits à la place (25/12, demande de Mehdi).
export default function ResultList<T extends { slug: string }>({
  title,
  note,
  items,
  page: wanted,
  arrows = false,
  onPage,
  children,
}: {
  title: string;
  // Rien ne rentre dans le budget : le prix le plus proche.
  note?: string | null;
  items: T[];
  page: number;
  arrows?: boolean;
  onPage: (page: number) => void;
  children: (item: T) => ReactNode;
}) {
  const size = usePerPage();
  const { page, pages, detail } = pagesOf(items.length, wanted, size);
  // Une page tournée, au bouton ou au doigt : on la lit depuis ses premiers produits.
  const turn = (next: number) => {
    onPage(next);
    backToResults();
  };
  return (
    // `one-page` : pas de ligne des pages (accessoires à flèches, ou tout sur une page), la mise en page lui reprend sa place.
    <section aria-labelledby={RESULTS_TITLE} className={`shop-results ${arrows ? "with-arrows" : ""} ${arrows || pages <= 1 ? "one-page" : ""}`}>
      <div className="results-head">
        <h2 id={RESULTS_TITLE} aria-live="polite" className={items.length > 0 ? "sr-only" : `text-xl ${note ? "budget-ink" : ""}`}>
          {title}
        </h2>
        <Pagination page={page} pages={pages} detail={detail} onChange={turn} />
      </div>
      {arrows && page > 1 ? <TurnArrow side="start" onClick={() => turn(page - 1)} /> : null}
      {note ? <p className="card budget-ink p-4">{note}</p> : null}
      {items.length > 0 ? (
        <ProductSlides key={items.map(({ slug }) => slug).join()} items={items} page={page} size={size} onPage={turn}>
          {children}
        </ProductSlides>
      ) : null}
      {arrows && page < pages ? <TurnArrow side="end" onClick={() => turn(page + 1)} /> : null}
    </section>
  );
}

function TurnArrow({ side, onClick }: { side: "start" | "end"; onClick: () => void }) {
  const back = side === "start";
  return (
    <button type="button" className="turn-arrow" data-side={side} aria-label={back ? "Produits précédents" : "Voir la suite"} onClick={onClick}>
      <ChevronDownIcon size={30} className={back ? "rotate-90" : "-rotate-90"} />
    </button>
  );
}
