"use client";

import { type PointerEvent, type ReactNode, type Ref, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import ProductImage from "@/components/ui/ProductImage";
import StandPhoto from "@/components/ui/StandPhoto";
import { stagePhoto } from "@/features/home/stageLayout";
import { request } from "./photosAhead";
import { type Circle, type Delta, glide, handMove, pose, reachOf, sideOfDrag, turnsOf } from "./turntable";

// La flèche est à droite et l'appareil part vers elle : la couleur de gauche arrive, comme avec le pouce vers la droite.
const ARROW: Delta = -1;
// Le temps d'un pas entier du manège.
const TURN_MS = 380;
// Le pouce a tourné jusque-là : l'autre couleur prend la place, même s'il est encore posé. Lâché avant, un petit geste franc suffit.
const TAKEN = 0.5;
const LET_GO = 0.2;
// À l'arrivée, une fois par visite, le neuf puis l'occasion tournent un peu et reviennent : la couleur d'à côté dépasse, on comprend que
// l'appareil se glisse (25/12, demande de Mehdi : « indique bien ça »).
const PEEK = 0.26;
const PEEK_MS = 1100;
let peeksLeft = 2;
// Là où la flèche se voit (device-card.css).
const BY_THUMB = "(hover: none), (max-width: 767px)";
const CALM = "(prefers-reduced-motion: reduce)";

type Shot = { src: string; index: number };
type Move = "comes" | "held" | "peeks";
type Turn = {
  // La photo de la couleur d'à côté.
  beside: (delta: Delta) => Shot;
  onTurn: (delta: Delta) => void;
  // Le petit tour de l'arrivée, après ce temps à l'écran (ms).
  peekAfter: number;
};

// La photo d'une carte de résultats, sur son socle (24/12, demande de Mehdi) : elle change avec le rond choisi. Le socle est un manège
// (25/12, idée de Mehdi) : l'appareil part le long du cercle et l'autre couleur vient prendre sa place. On peut aussi l'attraper : il
// suit le pouce, et revient si on le lâche trop tôt.
// `index` : le rang de la couleur. `children` : ce qui se pose contre la photo (la puce de sa couleur). `turn` : absent, le manège ne
// s'attrape pas (une seule couleur, un PC). La page produit a le même (30/12, demande de Mehdi) : `large`, la photo en grand, sans l'accentuer ;
// `backdrop`, sa couleur derrière ; `zoom`, le bouton qui l'ouvre en grand, qu'un glissement ne déclenche pas.
export default function ColorPhoto({
  src,
  index,
  sizes,
  alt = "",
  large = false,
  backdrop,
  zoom,
  children,
  turn,
}: Shot & { sizes: string; alt?: string; large?: boolean; backdrop?: ReactNode; zoom?: ReactNode; children?: ReactNode; turn?: Turn }) {
  // `id` : chaque photo garde son élément. Celle qui arrive devient celle qui reste, sans se recharger. `move` : elle prend la place, elle
  // est sous le pouce, ou elle dépasse et repart.
  const [stage, setStage] = useState<{ here: Shot & { id: number }; coming: (Shot & { id: number; side: Delta; move: Move }) | null }>({ here: { src, index, id: 0 }, coming: null });
  const { here, coming } = stage;
  // Largeur sur hauteur de la photo, lue sur elle dès qu'elle est chargée : la flèche se pose juste à côté de l'appareil.
  const [ratio, setRatio] = useState(0.85);
  function measure(image: Element | null | undefined) {
    if (image instanceof HTMLImageElement && image.naturalWidth) setRatio(Math.round((image.naturalWidth / image.naturalHeight) * 100) / 100);
  }
  const hereLayer = useRef<HTMLDivElement>(null);
  const comingLayer = useRef<HTMLDivElement>(null);
  const running = useRef<Animation[]>([]);
  const circle = useRef<Circle>({ radius: 0, depth: 0 });
  const drag = useRef<{ x: number; y: number; side: Delta | null; part: number } | null>(null);
  // Le geste en cours tourne l'appareil : il le reste jusqu'au lever du doigt, même une fois la couleur prise.
  const turning = useRef(false);
  // La flèche touchée pendant qu'il tourne : le pas suivant part aussi de son côté, même quand on repasse de la première puce à la dernière.
  const byArrow = useRef(false);

  const bring = (shot: Shot, side: Delta, move: Move) => setStage({ here, coming: { ...shot, id: here.id + 1, side, move } });
  const settle = (arrived: boolean) => setStage(({ here: old, coming: next }) => ({ here: arrived && next ? { src: next.src, index: next.index, id: next.id } : old, coming: null }));

  const layers = () => [hereLayer.current, comingLayer.current];
  function hold(part: number, side: Delta) {
    const turned = turnsOf(part, side);
    layers().forEach((layer, one) => layer && Object.assign(layer.style, pose(turned[one], circle.current)));
  }
  // D'arrêt en arrêt, jusqu'au bout (1) ou au départ (0).
  function play(stops: number[], side: Delta, ms: number) {
    const paths = stops.map((part) => turnsOf(part, side));
    running.current = layers().flatMap((layer, one) =>
      layer
        ? [layer.animate(glide(paths.map((path) => path[one]), circle.current), { duration: matchMedia(CALM).matches ? 1 : ms, easing: "cubic-bezier(0.3, 0.5, 0.3, 1)", fill: "forwards" })]
        : [],
    );
    const [last] = running.current;
    if (last) last.onfinish = () => settle(stops.at(-1) === 1);
  }
  const release = (from: number, to: 0 | 1, side: Delta) => play([from, to], side, Math.max(220, TURN_MS * Math.abs(to - from)));

  useLayoutEffect(() => {
    const plinth = hereLayer.current?.closest(".stand")?.querySelector<HTMLElement>(".stage-plinth");
    circle.current = { radius: (plinth?.offsetWidth ?? 0) / 2, depth: (plinth?.offsetHeight ?? 0) * 0.3 };
    for (const one of running.current) one.cancel();
    running.current = [];
    if (!coming) {
      hereLayer.current?.removeAttribute("style");
    } else if (coming.move === "held") {
      hold(drag.current?.part ?? 0, coming.side);
    } else if (coming.move === "peeks") {
      play([0, PEEK, 0], coming.side, PEEK_MS);
    } else {
      release(0, 1, coming.side);
    }
    // Un seul départ par photo qui arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Une autre couleur choisie ailleurs (un rond, une variante) : le manège l'amène, du côté où l'on va dans les ronds. S'il tourne déjà,
  // il finit d'abord : rien ne saute quand on touche plusieurs ronds de suite.
  useEffect(() => {
    if (coming) return;
    const side = byArrow.current ? ARROW : index < here.index ? -1 : 1;
    byArrow.current = false;
    if (src === here.src) return;
    // Une autre choisie pendant le chargement : cette photo arrive trop tard, on ne la montre pas.
    let late = false;
    const show = () => {
      if (!late) setStage({ here, coming: { src, index, id: here.id + 1, side, move: "comes" } });
    };
    request(src, sizes, "auto", !large).decode().then(show, show);
    return () => {
      late = true;
    };
  }, [src, index, sizes, large, here, coming]);

  // Le petit tour qui montre le geste : au doigt seulement, quand la photo est bien à l'écran, au-dessus du menu du bas.
  const rail = useRef<HTMLDivElement>(null);
  const peek = useEffectEvent(() => {
    if (peeksLeft === 0 || coming || !turn || rail.current?.closest("[inert]")) return;
    peeksLeft -= 1;
    bring(turn.beside(ARROW), ARROW, "peeks");
  });
  const turns = turn !== undefined;
  const delay = turn?.peekAfter ?? 0;
  useEffect(() => {
    if (peeksLeft === 0 || !turns || !rail.current || !matchMedia(BY_THUMB).matches || matchMedia(CALM).matches) return;
    let wait = 0;
    let done = false;
    const seen = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        window.clearTimeout(wait);
        if (!isIntersecting || done) return;
        wait = window.setTimeout(() => {
          done = true;
          peek();
        }, delay);
      },
      { threshold: 1, rootMargin: "0px 0px -72px" },
    );
    seen.observe(rail.current);
    return () => {
      window.clearTimeout(wait);
      seen.disconnect();
    };
  }, [turns, delay]);

  // Android prend un geste un peu de travers pour un défilement et le coupe (31/12) : on lui refuse dès que l'appareil tourne. React
  // n'écoute `touchmove` qu'en passif, d'où l'écoute à la main.
  useEffect(() => {
    const place = rail.current;
    const keep = (event: TouchEvent) => {
      if (turning.current && event.cancelable) event.preventDefault();
    };
    place?.addEventListener("touchmove", keep, { passive: false });
    return () => place?.removeEventListener("touchmove", keep);
  }, [turns]);

  function grab(event: PointerEvent) {
    // Ce geste est pour la couleur : le bloc ne change pas de modèle (ModelParade).
    event.stopPropagation();
    turning.current = false;
    if (!event.isPrimary || event.button !== 0) return;
    // Attrapé pendant qu'il tourne encore : il finit d'un coup.
    if (coming) settle(coming.src === src);
    drag.current = { x: event.clientX, y: event.clientY, side: null, part: 0 };
  }
  function take(delta: Delta) {
    drag.current = null;
    turn?.onTurn(delta);
  }
  function follow({ clientX, clientY, currentTarget, pointerId, pointerType }: PointerEvent) {
    const hand = drag.current;
    if (!hand || !turn) return;
    const [across, down] = [clientX - hand.x, clientY - hand.y];
    if (hand.side === null) {
      const move = handMove(across, down, pointerType === "mouse");
      if (move === "rest") return;
      currentTarget.setPointerCapture(pointerId);
      if (move === "moves") return;
      turning.current = true;
    }
    const side = sideOfDrag(across);
    hand.part = Math.min(1, Math.abs(across) / reachOf(circle.current));
    if (hand.side !== side) {
      hand.side = side;
      // Tout de suite : le pouce peut se lever avant l'image suivante.
      flushSync(() => bring(turn.beside(side), side, "held"));
    }
    hold(hand.part, side);
    if (hand.part >= TAKEN) {
      release(hand.part, 1, side);
      take(side);
    }
  }
  function letGo(taken: boolean) {
    const hand = drag.current;
    drag.current = null;
    if (!hand?.side) return;
    const goes = taken && hand.part >= LET_GO;
    release(hand.part, goes ? 1 : 0, hand.side);
    if (goes) take(hand.side);
  }

  function next() {
    if (!turn) return;
    if (coming) byArrow.current = true;
    else bring(turn.beside(ARROW), ARROW, "comes");
    turn.onTurn(ARROW);
  }

  return (
    <StandPhoto
      src={null}
      alt=""
      sizes={sizes}
      shape={ratio}
      backdrop={backdrop}
      waiting={!coming && src !== here.src}
      fallback={
        <>
          {turn ? <Orbit ref={(arrow) => measure(arrow?.nextElementSibling?.querySelector("img"))} ratio={ratio} /> : null}
          <Layer key={here.id} ref={hereLayer} src={here.src} alt={alt} sharp={!large} sizes={sizes} onLoad={measure} />
          {coming ? <Layer key={coming.id} ref={comingLayer} src={coming.src} alt="" sharp={!large} sizes={sizes} onLoad={measure} /> : null}
          {children}
          {/* Ce qu'on attrape : l'appareil et son socle. La flèche, à droite, fait tourner d'un pas. La photo n'ouvre pas la fiche :
              seul le bouton de la carte le fait (29/12, demande de Mehdi). */}
          {turn ? (
            <div ref={rail} className="turn-rail" onPointerDown={grab} onPointerMove={follow} onPointerUp={() => letGo(true)} onPointerCancel={() => letGo(false)}>
              {zoom}
              <span className="turn-orbit" style={{ aspectRatio: ratio }}>
                <button type="button" aria-label="Changer de couleur" className="turn-next" onClick={next} />
              </span>
            </div>
          ) : (
            zoom
          )}
        </>
      }
    />
  );
}

function Layer({ ref, src, alt, sharp, sizes, onLoad }: { ref: Ref<HTMLDivElement>; src: string; alt: string; sharp: boolean; sizes: string; onLoad: (image: Element) => void }) {
  return (
    <div ref={ref} className="turn-layer" onLoadCapture={(event) => onLoad(event.target as Element)}>
      <ProductImage src={stagePhoto(src, sharp)} alt={alt} sizes={sizes} eager className="" />
    </div>
  );
}

// La flèche du manège : un ruban qui tourne comme lui, fin derrière, épais devant, et qui part vers la droite.
function Orbit({ ref, ratio }: { ref: Ref<HTMLSpanElement>; ratio: number }) {
  return (
    <span ref={ref} aria-hidden="true" className="turn-orbit" style={{ aspectRatio: ratio }}>
      <svg viewBox="0 0 28 24" fill="currentColor">
        <path d="M24 5A12 7.6 0 1 0 17 18.1L16.4 14.7A10.2 5.6 0 1 1 23.8 5.8Z" />
        <path d="M15.6 12.2 24.8 15.2 17.6 21.4Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
