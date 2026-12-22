"use client";

import { useCallback, useEffect, useRef } from "react";
import { CAROUSEL_SCROLL_QUIET_MS, STILL_QUERY, driftDelay, isUserScroll, loopStart, recenterDelay } from "./driftRules";

// Repris du carrousel de Niwa Food (11/11) : sur DropZone, il défile seul et se saisit au doigt ou à la molette.

const SETTLE_DELAY_MS = 140;
const AUTOPLAY_SPEED_PX_S = 42;
const RESUME_DELAY_MS = 2500;

// Défilement horizontal en boucle, avec dérive automatique.
//
// Deux éléments : le conteneur qui défile (`scrollerRef`) et, dedans, la piste (`trackRef`) qui porte les cartes. La
// liste est rendue trois fois par l'appelant. Deux mouvements s'additionnent :
//  - les gestes de la personne, par le défilement natif du conteneur (`scrollLeft`) ;
//  - la dérive, une animation `transform` de la piste sur la longueur d'une copie, en boucle. Le navigateur la joue
//    seul, au sous-pixel, même quand JavaScript est occupé (voir driftRules).
// Les copies étant identiques, le retour au début de l'animation ne se voit pas.
//
// `stillOnPhone` (22/12, les catégories) : sur téléphone (STILL_QUERY), rien de tout cela, une seule copie est affichée, en
// grille (carousel.css). Quatre cartes tiennent à l'écran : les faire défiler n'apportait rien.
//
// Pas de scroll-snap sur le conteneur quand il boucle : il ramènerait à l'ancre après chaque écriture.
export function useInfiniteCarousel(itemCount: number, autoplaySpeed = AUTOPLAY_SPEED_PX_S, stillOnPhone = false) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  // Des refs et non du state : ces valeurs changent à chaque geste, le state provoquerait un rendu à chaque fois.
  const drift = useRef<Animation | null>(null);
  const period = useRef(0);
  const isPaused = useRef(false);
  const isVisible = useRef(true);
  const isTouching = useRef(false);
  const holdUntil = useRef(0);
  const lastPageScroll = useRef(-Infinity);
  // La dernière position que NOUS avons écrite, pour ne pas prendre nos propres écritures pour des gestes.
  const lastWrittenLeft = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Lance, suspend ou programme la dérive selon la situation.
  const update = useCallback(function refresh() {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    const animation = drift.current;
    if (!animation) return;
    const delay = driftDelay({
      paused: isPaused.current,
      visible: isVisible.current,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      now: performance.now(),
      holdUntil: holdUntil.current,
    });
    if (delay === 0) {
      animation.play();
      return;
    }
    animation.pause();
    if (delay !== null) resumeTimer.current = setTimeout(refresh, delay);
  }, []);

  // Retient la dérive pendant un moment. Toujours avec une échéance : sur téléphone, un `touchend` peut ne jamais
  // arriver (le doigt quitte l'écran ailleurs), une pause sans fin figerait le carrousel.
  const hold = useCallback(
    (duration: number) => {
      holdUntil.current = Math.max(holdUntil.current, performance.now() + duration);
      update();
    },
    [update],
  );

  const setScrollLeft = useCallback((el: HTMLDivElement, left: number) => {
    el.scrollLeft = left;
    // Lue après l'écriture : le navigateur arrondit, c'est la position réellement obtenue qui compte.
    lastWrittenLeft.current = el.scrollLeft;
  }, []);

  // Le déplacement actuel de la piste, en pixels.
  const driftOffset = useCallback(() => {
    const time = Number(drift.current?.currentTime ?? 0);
    return ((time / 1000) * autoplaySpeed) % (period.current || 1);
  }, [autoplaySpeed]);

  // Replace la boucle au milieu sans que l'image bouge (voir loopStart).
  const place = useCallback(
    (position: number) => {
      const el = scrollerRef.current;
      if (!el || !period.current) return;
      const { left, offset } = loopStart(position, period.current);
      setScrollLeft(el, left);
      if (drift.current) {
        drift.current.currentTime = (offset / autoplaySpeed) * 1000;
      } else {
        // Sans dérive (mouvements réduits) : tout passe par le défilement.
        setScrollLeft(el, left + offset);
      }
    },
    [autoplaySpeed, setScrollLeft],
  );

  // ---------- La dérive ----------

  useEffect(() => {
    const el = scrollerRef.current;
    const track = trackRef.current;
    if (itemCount === 0 || !el || !track) return;

    // Écouté et non testé une fois : « Réduire les animations » peut être basculé pendant que la page est ouverte.
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const stillQuery = window.matchMedia(STILL_QUERY);

    // (Re)construit l'animation : au départ, et quand la taille des cartes change.
    function build() {
      const scroller = scrollerRef.current;
      const rail = trackRef.current;
      if (!scroller || !rail) return;
      if (stillOnPhone && stillQuery.matches) {
        // Passage en mode téléphone page ouverte (fenêtre rétrécie, tablette tournée) : on arrête la boucle.
        if (period.current) scroller.scrollLeft = 0;
        drift.current?.cancel();
        drift.current = null;
        period.current = 0;
        return;
      }
      // La longueur d'une copie, mesurée entre une carte et la même carte de la copie suivante.
      const first = rail.children[0];
      const twin = rail.children[itemCount];
      if (!first || !twin) return;
      const length = twin.getBoundingClientRect().left - first.getBoundingClientRect().left;
      const previous = period.current;
      const upToDate = Math.abs(length - previous) < 0.5 && (drift.current !== null) === !motionQuery.matches;
      if (length <= 0 || upToDate) return;
      // La position vue, rapportée à la nouvelle longueur ; au départ, le début de la copie du milieu.
      const position = previous ? ((scroller.scrollLeft + driftOffset()) / previous) * length : length;
      drift.current?.cancel();
      drift.current = null;
      period.current = length;
      // Trop peu de contenu pour déborder : une simple rangée, sans boucle.
      if (length * 3 <= scroller.clientWidth) {
        period.current = 0;
        return;
      }
      if (!motionQuery.matches) {
        drift.current = rail.animate([{ transform: "translate3d(0, 0, 0)" }, { transform: `translate3d(${-length}px, 0, 0)` }], {
          duration: (length / autoplaySpeed) * 1000,
          iterations: Infinity,
          easing: "linear",
        });
        drift.current.pause();
      }
      place(position);
      update();
    }

    // Pas d'animation hors écran : du calcul perdu, et de la batterie.
    const visibility = new IntersectionObserver(([entry]) => {
      isVisible.current = entry.isIntersecting;
      update();
    });
    visibility.observe(el);

    const resize = new ResizeObserver(build);
    resize.observe(el);
    if (track.children[0]) resize.observe(track.children[0]);

    // Écoutés sur `window`, en passif (aucun risque pour le défilement) : ils servent à n'écrire `scrollLeft` que
    // quand la page est calme (recenterDelay). La dérive, elle, continue pendant que la page défile.
    const onTouchStart = () => {
      isTouching.current = true;
    };
    const onTouchEnd = () => {
      isTouching.current = false;
    };
    const onPageScroll = () => {
      lastPageScroll.current = performance.now();
    };
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onPageScroll, { passive: true });
    motionQuery.addEventListener("change", build);
    stillQuery.addEventListener("change", build);

    build();

    return () => {
      visibility.disconnect();
      resize.disconnect();
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("scroll", onPageScroll);
      motionQuery.removeEventListener("change", build);
      stillQuery.removeEventListener("change", build);
      drift.current?.cancel();
      drift.current = null;
      period.current = 0;
      if (settleTimer.current) clearTimeout(settleTimer.current);
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, [autoplaySpeed, itemCount, stillOnPhone, driftOffset, place, update]);

  // ---------- Les gestes ----------

  const handleScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || !isUserScroll(el.scrollLeft, lastWrittenLeft.current)) return;
    // Un geste ou son élan : la dérive se tait, et une fois le calme revenu la boucle est replacée au milieu.
    hold(CAROUSEL_SCROLL_QUIET_MS);
    if (settleTimer.current) clearTimeout(settleTimer.current);
    const settle = () => {
      const wait = recenterDelay({ touching: isTouching.current, msSincePageScroll: performance.now() - lastPageScroll.current });
      if (wait > 0) {
        settleTimer.current = setTimeout(settle, wait);
        return;
      }
      const current = scrollerRef.current;
      if (current) place(current.scrollLeft + driftOffset());
    };
    settleTimer.current = setTimeout(settle, SETTLE_DELAY_MS);
  }, [driftOffset, hold, place]);

  const scrollManually = useCallback(
    (direction: -1 | 1) => {
      const el = scrollerRef.current;
      if (!el) return;

      hold(RESUME_DELAY_MS);
      const firstItem = trackRef.current?.firstElementChild;
      const itemWidth = firstItem instanceof HTMLElement ? firstItem.getBoundingClientRect().width : el.clientWidth * 0.75;
      const gap = trackRef.current ? Number.parseFloat(getComputedStyle(trackRef.current).columnGap) || 0 : 0;
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

      el.scrollTo({ left: el.scrollLeft + direction * (itemWidth + gap), behavior });
    },
    [hold],
  );

  // Une pause franche, sans échéance : la souris dessus ou le clavier. Elle s'arrête quand ils s'en vont.
  const setPaused = useCallback(
    (paused: boolean) => {
      isPaused.current = paused;
      if (!paused) holdUntil.current = 0;
      update();
    },
    [update],
  );

  // Filtré sur le type de pointeur : sur téléphone, un toucher émet un `pointerenter` SANS `pointerleave` (le pointeur
  // tactile cesse d'exister au lieu de sortir). Le tactile passe donc uniquement par les pauses à échéance.
  const scrollerHandlers = {
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") setPaused(true);
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") setPaused(false);
    },
    onFocus: () => setPaused(true),
    onBlur: () => setPaused(false),
    onTouchStart: () => hold(RESUME_DELAY_MS),
    onTouchEnd: () => hold(RESUME_DELAY_MS),
    onWheel: () => hold(RESUME_DELAY_MS),
  };

  return { scrollerRef, trackRef, handleScroll, scrollerHandlers, scrollManually };
}
