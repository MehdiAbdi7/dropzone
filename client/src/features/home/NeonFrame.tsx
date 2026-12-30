"use client";

import { useEffect, useRef, useState } from "react";
import { framePaths, type SectionLayout } from "./framePaths";

// La place d'un élément dans la section, sans les glissements en cours (offsetLeft ignore les transformations).
function placeIn(host: HTMLElement, element: HTMLElement) {
  let [left, top] = [0, 0];
  for (let node: HTMLElement | null = element; node && node !== host; node = node.offsetParent as HTMLElement | null) {
    left += node.offsetLeft;
    top += node.offsetTop;
  }
  return { left, top, bottom: top + element.offsetHeight };
}

function measure(host: HTMLElement): SectionLayout | null {
  const rule = host.querySelector<HTMLElement>(".rule-gradient");
  const title = host.querySelector<HTMLElement>("h2");
  // Les onglets et les cartes du bloc : ni celles posées dans une autre, ni celles d'une bande d'arrivages qui s'en va.
  const cards = [...host.querySelectorAll<HTMLElement>(".segmented, .card:not(.card .card, [inert] .card)")].filter((card) => card.offsetWidth > 0);
  if (!rule || !title || cards.length === 0) return null;
  const places = cards.map((card) => placeIn(host, card));
  const line = placeIn(host, rule);
  return {
    width: host.offsetWidth,
    titleLeft: line.left,
    titleY: (line.top + line.bottom) / 2,
    titleTop: placeIn(host, title).top,
    box: {
      left: Math.min(...places.map(({ left }) => left)),
      top: Math.min(...places.map(({ top }) => top)),
      bottom: Math.max(...places.map(({ bottom }) => bottom)),
    },
  };
}

const SIDES = [
  { side: "left", color: "#3358ff", core: "#c3d2ff" },
  { side: "right", color: "#ff2e4d", core: "#ffc2ca" },
];

// Les néons de chaque côté d'une section de l'accueil, avec la lumière du hero : le trait et son halo, sa lueur large sur le mur, et le
// cœur blanc qui s'allume au sommet (`neon-light`). Rien dans le HTML du serveur : le tracé dépend de la mise en page. À poser dans un
// parent en `position: relative` qui contient la section.
export default function NeonFrame({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<(ReturnType<typeof framePaths> & { width: number }) | null>(null);

  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    // La section change de taille quand ses produits arrivent, quand une réponse s'ouvre ou quand l'écran tourne.
    const observer = new ResizeObserver(() => {
      const layout = measure(host);
      setFrame(layout && { ...framePaths(layout), width: layout.width });
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  if (!frame) return <div ref={ref} aria-hidden="true" className="neon-frame" />;
  const { paths, right, bottom, width } = frame;
  const d = paths.join("");
  // Sur téléphone, le hero dessine ses néons aux deux tiers : traits, halos et lueur suivent.
  const scale = width < 640 ? 0.65 : 1;
  // La zone des flous, en pixels : le dessin plus l'étendue de sa lumière. Plus petite, la lumière s'arrête sur une ligne ; plus grande,
  // chaque calque pèse pour rien dans la mémoire du téléphone.
  const reach = 126 * scale;
  const zone = { filterUnits: "userSpaceOnUse", x: -60, y: -reach - 40, width: right + reach + 60, height: bottom + reach * 2 + 40 } as const;
  const size = { width: right, height: bottom };
  return (
    <div ref={ref} aria-hidden="true" className="neon-frame">
      {SIDES.map(({ side, color, core }) => {
        const wall = `${id}-${side}-wall`;
        const glow = `${id}-${side}-glow`;
        const light = (
          <>
            <path d={d} className="neon-halo" stroke={color} strokeWidth={9 * scale} filter={`url(#${glow})`} />
            <path d={d} className="neon-core" data-side={side} stroke={core} strokeWidth={2.5 * scale} />
          </>
        );
        return (
          <div key={side} className="neon-sides" data-side={side}>
            <svg {...size}>
              <defs>
                <filter id={wall} {...zone}>
                  <feGaussianBlur stdDeviation={42 * scale} />
                </filter>
                <filter id={glow} {...zone}>
                  <feGaussianBlur stdDeviation={5 * scale} result="near" />
                  <feGaussianBlur in="SourceGraphic" stdDeviation={16 * scale} result="wide" />
                  <feMerge>
                    <feMergeNode in="wide" />
                    <feMergeNode in="wide" />
                    <feMergeNode in="near" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <path d={d} className="neon-wash" stroke={color} strokeWidth={70 * scale} filter={`url(#${wall})`} />
              <path d={d} stroke={color} strokeWidth={3 * scale} opacity={0.85} filter={`url(#${glow})`} />
              {/* Sur un écran tactile, la lumière vive est dans ce calque et respire avec le trait (hero-intro.css). */}
              <g className="neon-touch">{light}</g>
            </svg>
            <svg {...size} className="neon-light">{light}</svg>
          </div>
        );
      })}
    </div>
  );
}
