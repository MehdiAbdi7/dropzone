"use client";

import { useEffect, useRef, useState } from "react";
import EdgeHint from "@/components/ui/EdgeHint";
import { GOOGLE_RATING, publishedReviews, REVIEWS } from "./reviews";
import TypedText from "./TypedText";
import TypedTitle from "./TypedTitle";
import TypeOnView from "./TypeOnView";

// Le « G » de Google, en ses quatre couleurs (20/12). Décoratif : le mot « Google » est toujours écrit à côté.
function GoogleLogo({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={`inline-block shrink-0 ${className}`}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

// Les cinq étoiles, qui se remplissent une à une à chaque fois qu'elles arrivent à l'écran (19/12, demande de Mehdi) : à
// l'affichage, puis à chaque avis qu'on fait passer. `IntersectionObserver` prévient quand l'élément entre ou sort de la
// vue, y compris dans la bande qui défile ; retirer puis remettre `data-shown` rejoue l'animation CSS. Sans JavaScript,
// ou avant la première mesure, l'attribut est absent et les étoiles restent pleines.
function Stars() {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<boolean>();

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setShown(entry.isIntersecting), { threshold: 0.9 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={ref} role="img" aria-label="5 étoiles sur 5" data-shown={shown} className="review-stars tracking-widest text-amber-400">
      {[0, 1, 2, 3, 4].map((star) => (
        <span key={star} aria-hidden="true" style={{ animationDelay: `${star * 0.16}s` }}>
          ★
        </span>
      ))}
    </span>
  );
}

// Un avis s'écrit en 3 secondes au plus, quelle que soit sa longueur (20/12) : à la vitesse d'un titre, un long avis
// prendrait plus de vingt secondes et le client partirait avant de l'avoir lu.
const REVIEW_MS = 3000;

// Les avis Google sur l'accueil : la note, quelques avis, et le lien vers tous les autres. Les textes sont entiers
// partout (19/12, « plus besoin de lire la suite »). Sur téléphone, un avis à la fois, centré, qu'on change avec les flèches
// ou au doigt ; à partir de `sm`, une grille.
export default function GoogleReviews() {
  const reviews = publishedReviews(REVIEWS);
  const list = useRef<HTMLUListElement>(null);
  // Une carte à la fois ; au bout, la flèche ramène à l'autre extrémité.
  function move(direction: 1 | -1) {
    const scroller = list.current;
    if (!scroller) return;
    const [first, second] = scroller.children as HTMLCollectionOf<HTMLElement>;
    const end = scroller.scrollWidth - scroller.clientWidth;
    const atEdge = direction === 1 ? scroller.scrollLeft >= end - 4 : scroller.scrollLeft <= 4;
    if (atEdge) scroller.scrollTo({ left: direction === 1 ? 0 : end, behavior: "smooth" });
    else scroller.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft), behavior: "smooth" });
  }
  return (
    <section aria-labelledby="reviews-title" className="container-page space-y-6 py-14">
      <div className="space-y-2 text-center">
        <TypedTitle id="reviews-title" className="text-2xl sm:text-3xl" title="L'avis de nos clients" />
        <p className="flex flex-wrap items-center justify-center gap-2 text-ink-muted">
          <strong className="font-display text-xl text-ink">{GOOGLE_RATING.score}</strong>
          <Stars />
          <GoogleLogo className="size-5" />
          <TypeOnView as="span">
            <span className="sr-only">{`${GOOGLE_RATING.count} avis sur Google`}</span>
            <TypedText text={`${GOOGLE_RATING.count} avis sur Google`} />
          </TypeOnView>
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
                <blockquote className="review-text flex-1 text-sm whitespace-pre-line">
                  {/* Chaque avis attend d'être à l'écran : sur téléphone, il s'écrit quand on y arrive avec la flèche.
                      Sur grand écran, les avis sont en grille et ne s'écrivent pas (hero-intro.css). */}
                  <TypeOnView>
                    <span className="sr-only">{review.text}</span>
                    <TypedText text={review.text} step={Math.min(45, Math.round(REVIEW_MS / review.text.length))} />
                  </TypeOnView>
                </blockquote>
                <p className="text-sm">
                  <span className="block font-bold">{review.author}</span>
                  <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <GoogleLogo className="size-3.5" />
                    <span>Avis publié sur Google{review.date ? `, ${review.date}` : ""}</span>
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="text-center">
        <a href={GOOGLE_RATING.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-small btn-pill">
          <GoogleLogo />
          Voir tous les avis sur Google
        </a>
      </p>
    </section>
  );
}
