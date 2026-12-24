"use client";

import type { ReactNode } from "react";
import Pagination from "@/components/ui/Pagination";
import ProductSlides from "./ProductSlides";
import { PER_PAGE, pagesOf } from "./results";

export const RESULTS_TITLE = "results-title";

// Le début de la liste est passé au-dessus de l'écran (téléphone, ou une fenêtre basse) : un filtre ou une page y ramène.
export function backToResults() {
  const title = document.getElementById(RESULTS_TITLE);
  if (title && title.getBoundingClientRect().top < 0) title.scrollIntoView({ block: "start", behavior: "instant" });
}

// Les résultats d'une recherche de la Boutique (24/12), appareils ou accessoires : où l'on en est, et les produits 4 par 4. Le titre
// n'est écrit que lorsqu'il n'y a rien (demande de Mehdi : le nombre est déjà dans « 1 à 4 sur 62 ») ; un lecteur d'écran le dit toujours.
export default function ResultList<T extends { slug: string }>({
  title,
  note,
  items,
  page: wanted,
  wide = false,
  onPage,
  children,
}: {
  title: string;
  // Rien ne rentre dans le budget : le prix le plus proche.
  note?: string | null;
  items: T[];
  page: number;
  // Chaque carte prend la place de deux : deux par page.
  wide?: boolean;
  onPage: (page: number) => void;
  children: (item: T) => ReactNode;
}) {
  const size = wide ? PER_PAGE / 2 : PER_PAGE;
  const { page, pages, detail } = pagesOf(items.length, wanted, size);
  return (
    <section aria-labelledby={RESULTS_TITLE} className="shop-results">
      <div className="results-head">
        <h2 id={RESULTS_TITLE} aria-live="polite" className={items.length > 0 ? "sr-only" : "text-xl"}>
          {title}
        </h2>
        <Pagination
          page={page}
          pages={pages}
          detail={detail}
          onChange={(next) => {
            onPage(next);
            backToResults();
          }}
        />
      </div>
      {note ? <p className="card p-4">{note}</p> : null}
      {items.length > 0 ? (
        <ProductSlides key={`${size} ${items.map(({ slug }) => slug).join()}`} items={items} page={page} size={size} onPage={onPage}>
          {children}
        </ProductSlides>
      ) : null}
    </section>
  );
}
