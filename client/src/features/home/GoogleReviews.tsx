"use client";

import { useEffect, useRef, useState } from "react";
import EdgeHint from "@/components/ui/EdgeHint";
import { GOOGLE_RATING, publishedReviews, REVIEWS } from "./reviews";

const Stars = () => (
  <span role="img" aria-label="5 étoiles sur 5" className="tracking-widest text-amber-400">
    ★★★★★
  </span>
);

// Le texte d'un avis. Sur téléphone, il est coupé à cinq lignes, avec « Lire la suite » (18/12, remarque de Mehdi) : le bouton
// n'apparaît QUE si le texte est vraiment coupé. Avant, on comptait les lettres (plus de 180) : un avis de 190 lettres tient
// pourtant sur cinq lignes, et « Lire la suite » ne montrait rien de plus. On mesure donc ce que le navigateur affiche : si la
// hauteur du texte entier (`scrollHeight`) dépasse celle de la zone visible (`clientHeight`), quelque chose est caché.
function ReviewText({ text, open, onToggle }: { text: string; open: boolean; onToggle: () => void }) {
  const quote = useRef<HTMLQuoteElement>(null);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    const element = quote.current;
    // Déplié, tout est visible : on garde la dernière mesure, pour que « Réduire » reste là.
    if (!element || open) return;
    // L'observateur se déclenche dès qu'on l'installe, puis à chaque changement de taille (rotation du téléphone, police chargée).
    const observer = new ResizeObserver(() => setTruncated(element.scrollHeight > element.clientHeight + 1));
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, text]);

  return (
    <div className="flex-1 space-y-2">
      <blockquote ref={quote} className={`text-sm whitespace-pre-line ${open ? "" : "max-sm:line-clamp-5"}`}>
        {text}
      </blockquote>
      {truncated || open ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="text-sm font-semibold text-blue-ink underline sm:hidden"
        >
          {open ? "Réduire" : "Lire la suite"}
        </button>
      ) : null}
    </div>
  );
}

// Les avis Google sur l'accueil : la note, quelques avis, et le lien vers tous les autres. Sur téléphone, un avis à la
// fois, centré, qu'on change avec les flèches ou au doigt ; à partir de `sm`, une grille avec les textes entiers.
export default function GoogleReviews() {
  const reviews = publishedReviews(REVIEWS);
  const list = useRef<HTMLUListElement>(null);
  // L'avis déplié sur téléphone (son auteur) ; les flèches le referment.
  const [open, setOpen] = useState<string | null>(null);

  // Une carte à la fois ; au bout, la flèche ramène à l'autre extrémité.
  function move(direction: 1 | -1) {
    const scroller = list.current;
    if (!scroller) return;
    setOpen(null);
    const [first, second] = scroller.children as HTMLCollectionOf<HTMLElement>;
    const end = scroller.scrollWidth - scroller.clientWidth;
    const atEdge = direction === 1 ? scroller.scrollLeft >= end - 4 : scroller.scrollLeft <= 4;
    if (atEdge) scroller.scrollTo({ left: direction === 1 ? 0 : end, behavior: "smooth" });
    else scroller.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft), behavior: "smooth" });
  }
  return (
    <section aria-labelledby="reviews-title" className="container-page space-y-6 py-14">
      <div className="space-y-2 text-center">
        <h2 id="reviews-title" className="text-2xl sm:text-3xl">
          L&apos;avis de nos clients
        </h2>
        <p className="flex flex-wrap items-center justify-center gap-2 text-ink-muted">
          <strong className="font-display text-xl text-ink">{GOOGLE_RATING.score}</strong>
          <Stars />
          <span>{GOOGLE_RATING.count} avis sur Google</span>
        </p>
      </div>

      {reviews.length > 0 ? (
        <div dir="ltr" className="relative">
          {/* Sur téléphone, les mêmes flèches que les catégories de la sélection (ArrivalsCarousel). */}
          {reviews.length > 1 ? (
            <>
              <EdgeHint side="left" onClick={() => move(-1)} label="Avis précédent" className="-left-3.5 after:-left-0.5 sm:hidden" />
              <EdgeHint side="right" onClick={() => move(1)} label="Avis suivant" className="-right-3.5 after:-right-0.5 sm:hidden" />
            </>
          ) : null}
          <ul
            ref={list}
            aria-label="Avis publiés sur Google"
            className="-mx-4 flex snap-x snap-mandatory gap-8 overflow-x-auto overflow-y-hidden scroll-px-4 px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:px-0 lg:grid-cols-3"
          >
            {reviews.map((review) => (
              <li key={review.author} className="card neon-deco flex w-full shrink-0 snap-center flex-col gap-3 p-5 sm:w-auto">
                <Stars />
                <ReviewText
                  text={review.text}
                  open={open === review.author}
                  onToggle={() => setOpen(open === review.author ? null : review.author)}
                />
                <p className="text-sm">
                  <span className="block font-bold">{review.author}</span>
                  <span className="text-xs text-ink-muted">Avis publié sur Google{review.date ? `, ${review.date}` : ""}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="text-center">
        <a href={GOOGLE_RATING.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-small btn-pill">
          Voir tous les avis sur Google
        </a>
      </p>
    </section>
  );
}
