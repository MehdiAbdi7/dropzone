import { ChevronDownIcon } from "./icons";
import { pageList } from "./pageList";

// La pagination numérotée des longues listes (20/11 au back-office, 24/12 dans la Boutique) : « ‹ 1 2 [3] 4 … 24 › ». Masquée
// quand il n'y a qu'une page. Les numéros sont des boutons (la liste se relit sans recharger la page).
// `detail` (« 5 à 8 sur 28 ») : celle de la Boutique, la seule de sa liste, au-dessus des produits (24/12, demande de Mehdi). Sur
// ordinateur, « Précédent » et « Suivant » en toutes lettres. Sur téléphone : « ‹ », où l'on en est, « Suivant » ; toucher le milieu
// choisit une page dans la liste du téléphone.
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
        {large ? (
          <label className="page-jump">
            <span aria-live="polite">{detail}</span>
            <span className="page-jump-page">
              Page {page} sur {pages}
              <ChevronDownIcon size={12} />
            </span>
            <select aria-label="Aller à la page" value={page} onChange={({ target }) => onChange(Number(target.value))}>
              {Array.from({ length: pages }, (_, index) => (
                <option key={index} value={index + 1}>
                  Page {index + 1}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <PageArrow direction={1} named={large} page={page} pages={pages} onChange={onChange} />
      </div>
    </nav>
  );
}

type Turn = { page: number; pages: number; onChange: (page: number) => void };

function PageArrow({ direction, named = false, page, pages, onChange }: Turn & { direction: -1 | 1; named?: boolean }) {
  const next = page + direction;
  const name = named ? <span className={direction < 0 ? "max-sm:hidden" : ""}>{direction < 0 ? "Précédent" : "Suivant"}</span> : null;
  return (
    <button type="button" className="page-number page-arrow" aria-label={direction < 0 ? "Page précédente" : "Page suivante"} disabled={next < 1 || next > pages} onClick={() => onChange(next)}>
      {direction > 0 ? name : null}
      <ChevronDownIcon size={18} className={`shrink-0 ${direction < 0 ? "rotate-90" : "-rotate-90"}`} />
      {direction < 0 ? name : null}
    </button>
  );
}
