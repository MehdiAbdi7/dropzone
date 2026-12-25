import type { CSSProperties } from "react";
import { ChevronDownIcon } from "./icons";
import { pageList } from "./pageList";

// La pagination numérotée des longues listes (20/11 au back-office, 24/12 dans la Boutique) : « ‹ 1 2 [3] 4 … 24 › ». Masquée
// quand il n'y a qu'une page. Les numéros sont des boutons (la liste se relit sans recharger la page).
// `detail` (« 5 à 8 sur 28 ») : celle de la Boutique, la seule de sa liste, au-dessus des produits sur ordinateur, dessous ailleurs
// (demandes de Mehdi). Une capsule avec ses numéros entre deux flèches bleues, et où l'on en est ; sur ordinateur, « Précédent » et
// « Suivant » en toutes lettres (shop-filters.css).
export default function Pagination({ page, pages, detail, onChange }: Turn & { detail?: string }) {
  const large = detail !== undefined;
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className={`pagination ${large ? "shop-pages" : ""}`}>
      {large ? null : (
        <p className="text-sm font-bold">
          Page {page} sur {pages}
        </p>
      )}
      <div className="page-numbers">
        <PageArrow direction={-1} named={large} page={page} pages={pages} onChange={onChange} />
        {pageList(page, pages).map((item, index) =>
          item === "…" ? (
            <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-ink-muted">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className="page-number"
              aria-label={`Page ${item}`}
              aria-current={item === page ? "page" : undefined}
              onClick={() => onChange(item)}
            >
              {item}
            </button>
          ),
        )}
        <PageArrow direction={1} named={large} page={page} pages={pages} onChange={onChange} />
      </div>
      {large ? (
        <p className="page-seen" style={{ "--seen": page / pages } as CSSProperties}>
          <span aria-live="polite">
            Produits <b>{detail}</b>
          </span>
        </p>
      ) : null}
    </nav>
  );
}

type Turn = { page: number; pages: number; onChange: (page: number) => void };

function PageArrow({ direction, named = false, page, pages, onChange }: Turn & { direction: -1 | 1; named?: boolean }) {
  const next = page + direction;
  const name = named ? <span className="max-lg:hidden">{direction < 0 ? "Précédent" : "Suivant"}</span> : null;
  return (
    <button type="button" className="page-number page-arrow" aria-label={direction < 0 ? "Page précédente" : "Page suivante"} disabled={next < 1 || next > pages} onClick={() => onChange(next)}>
      {direction > 0 ? name : null}
      <ChevronDownIcon size={18} className={`shrink-0 ${direction < 0 ? "rotate-90" : "-rotate-90"}`} />
      {direction < 0 ? name : null}
    </button>
  );
}
