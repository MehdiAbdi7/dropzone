"use client";

import { useEffect, useRef, useState } from "react";
import { framePaths, type SectionLayout } from "./framePaths";

// La place d'un élément dans la section, sans les glissements en cours (offsetLeft ignore les transformations). Rien pour un élément
// caché, fixé à l'écran ou dans une fenêtre : il ne fait pas partie de la mise en page.
function placeIn(host: HTMLElement, element: HTMLElement) {
  let [left, top] = [0, 0];
  let node: HTMLElement | null = element;
  while (node && node !== host) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return node ? { left, top, bottom: top + element.offsetHeight } : null;
}

// Les onglets et les blocs de la page : ni ceux posés dans un autre, ni ceux d'une bande d'arrivages qui s'en va. `neon-box` : un bloc
// sans la carte du site (la recherche de la Boutique, un message).
const BLOCKS = ".segmented, .neon-box, .journey, .viewer, .category-card, .shop-panel, .card:not(.card .card, [inert] .card)";

function measure(host: HTMLElement): SectionLayout | null {
  const rule = host.querySelector<HTMLElement>(".rule-gradient:not(.card *)");
  const heading = host.querySelector<HTMLElement>("h1, h2");
  const line = rule && placeIn(host, rule);
  const text = heading && placeIn(host, heading);
  // Les traits doivent être ceux de CE titre : ni ceux d'une section plus bas (fiche d'un appareil), ni ceux d'un titre caché hors de
  // l'écran, à gauche (un rayon).
  const titled = line !== null && text !== null && line.left > 0 && line.top >= text.top && line.bottom <= text.bottom;
  // Un titre sans ses deux traits (« Commander ») fait partie du bloc : les néons passent au-dessus de lui.
  const blocks = [...host.querySelectorAll<HTMLElement>(titled ? BLOCKS : `${BLOCKS}, h1`)];
  const places = blocks.filter(({ offsetWidth }) => offsetWidth > 0).flatMap((block) => placeIn(host, block) ?? []);
  if (places.length === 0) return null;
  return {
    width: host.offsetWidth,
    title: titled ? { left: line.left, y: (line.top + line.bottom) / 2, top: text.top } : null,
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

// Les néons de chaque côté d'une section ou d'une page, avec la lumière du hero : le trait et son halo, sa lueur large sur le mur, et le
// cœur blanc qui s'allume au sommet (`neon-light`). Rien dans le HTML du serveur : le tracé dépend de la mise en page. À poser dans un
// parent en `position: relative` qui contient la section.
export default function NeonFrame({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<(NonNullable<ReturnType<typeof framePaths>> & { width: number }) | null>(null);

  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    const update = () => {
      const layout = measure(host);
      const drawn = layout && framePaths(layout);
      const next = drawn && { ...drawn, width: layout.width };
      setFrame((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    };
    // La section change de taille quand ses produits arrivent, quand une réponse s'ouvre ou quand l'écran tourne.
    const sizes = new ResizeObserver(update);
    sizes.observe(host);
    // Une page qui remplit l'écran garde sa hauteur quand son bloc change (de la connexion à l'inscription, panier vidé).
    let pending = 0;
    const contents = new MutationObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(update);
    });
    contents.observe(host, { childList: true, subtree: true });
    return () => {
      sizes.disconnect();
      contents.disconnect();
      cancelAnimationFrame(pending);
    };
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
