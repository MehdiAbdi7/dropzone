import type { MouseEvent, ReactNode } from "react";
import type { DiagramPoint } from "@/types/api";
import { DIAGRAM_HEIGHT, DIAGRAM_WIDTH, DIAGRAM_ZONES, type DiagramKind, type Shape } from "./diagramShapes";
import type { Zone } from "./diagramZones";

// La « radiographie » d'un reconditionné : un dessin de l'appareil, en bleu les pièces
// changées, un point jaune à l'endroit de chaque défaut. L'appareil lui-même reste gris : le bleu ne dit qu'une chose. Décoratif pour un lecteur
// d'écran (aria-hidden) : la légende en texte, à côté, porte l'information.
// Les couleurs viennent des variables du thème : justes en clair et en sombre.
// La forme de chaque zone est dans diagramShapes.ts.

type Style = { fill: string; stroke: string; strokeWidth: number; strokeOpacity?: number };
const NORMAL: Style = { fill: "var(--surface-2)", stroke: "var(--line)", strokeWidth: 1.5 };
// Un bleu plein et son halo (26/12, remarque de Mehdi : transparente, la pièce changée se remarquait mal).
const CHANGED: Style = { fill: "var(--blue)", stroke: "var(--blue)", strokeWidth: 2 };
// Une grande surface changée (cache arrière, écran, cadre) : bleu léger et contour bleu. En plein, elle noyait tout le dessin et on
// ne voyait plus les autres pièces (26/12, capture de Mehdi : « tout est devenu bleu »).
const SURFACE: Style = { fill: "color-mix(in srgb, var(--blue) 24%, var(--surface))", stroke: "var(--blue)", strokeWidth: 3 };
const SURFACES: readonly Zone[] = ["screen", "back", "frame", "lid", "palmRest", "case"];
const HALO: Style = { fill: "none", stroke: "var(--blue)", strokeWidth: 10, strokeOpacity: 0.28 };

function draw(shape: Shape, style: Style): ReactNode {
  if (shape?.type === "rect") {
    return (
      <rect
        x={shape.x}
        y={shape.y}
        width={shape.w}
        height={shape.h}
        rx={shape.r}
        {...style}
        // En pointillé, une pièce cachée sous le capot : un simple contour, pour ne pas trouer un cache changé.
        {...(shape.dashed && style === NORMAL ? { fill: "none", strokeDasharray: "4 3" } : {})}
      />
    );
  }
  if (shape?.type === "circle") {
    return <circle cx={shape.cx} cy={shape.cy} r={shape.r} {...style} />;
  }
  return null;
}

// Un point posé sur le dessin, avec son halo.
const Mark = ({ x, y, color }: DiagramPoint & { color: string }) => (
  <>
    <circle cx={x} cy={y} r={11} fill={color} fillOpacity={0.28} />
    <circle cx={x} cy={y} r={6} fill={color} stroke="var(--surface)" strokeWidth={2} />
  </>
);

const OUTLINES: Record<DiagramKind, ReactNode> = {
  phone: (
    <>
      <rect x={10} y={8} width={90} height={186} rx={16} fill="var(--surface)" stroke="var(--ink-muted)" strokeWidth={2} />
      <rect x={120} y={8} width={90} height={186} rx={16} fill="var(--surface)" stroke="var(--ink-muted)" strokeWidth={2} />
    </>
  ),
  tablet: (
    <>
      <rect x={6} y={34} width={98} height={132} rx={12} fill="var(--surface)" stroke="var(--ink-muted)" strokeWidth={2} />
      <rect x={116} y={34} width={98} height={132} rx={12} fill="var(--surface)" stroke="var(--ink-muted)" strokeWidth={2} />
    </>
  ),
  laptop: <path d="M30 108 H190 L210 190 H10 Z" fill="var(--surface)" stroke="var(--ink-muted)" strokeWidth={2} />,
  watch: <circle cx={160} cy={100} r={48} fill="var(--surface)" stroke="var(--ink-muted)" strokeWidth={2} />,
};

// Où poser la coche verte d'un appareil intact : une au milieu de chaque face dessinée.
const INTACT_SPOTS: Record<DiagramKind, [number, number][]> = {
  phone: [[55, 101], [165, 101]],
  tablet: [[55, 100], [165, 100]],
  laptop: [[110, 56], [110, 150]],
  watch: [[60, 100], [160, 100]],
};

// Un dixième près : assez fin pour un clic, et des nombres courts à ranger.
const tenth = (value: number) => Math.round(value * 10) / 10;

export default function DeviceDiagram({
  kind,
  replaced,
  defects,
  replacedDots = [],
  defectDots = [],
  onPick,
  activeDot,
  intact = false,
}: {
  kind: DiagramKind;
  replaced: Zone[];
  defects: Zone[];
  // Les points posés à la main (27/11) : un point bleu pour une pièce hors de toute zone, un point jaune pour un défaut (la couleur de la rubrique « Défauts visibles », 15/12).
  replacedDots?: DiagramPoint[];
  defectDots?: DiagramPoint[];
  // Le back-office : le dessin devient cliquable pour placer un point (27/11). Sur la boutique, il reste décoratif.
  onPick?: (point: DiagramPoint) => void;
  // Le point en cours de placement, entouré pour le repérer parmi les autres.
  activeDot?: DiagramPoint;
  // Rien de changé, aucun défaut, aucune limite (26/12, demande de Mehdi) : une coche verte le dit sur le dessin.
  intact?: boolean;
}) {
  const zones = DIAGRAM_ZONES[kind];
  const dotOf = (zone: Zone) => zones.find(([name]) => name === zone)?.[1].dot;

  // La position du clic dans le repère du dessin : la place sur l'écran, ramenée aux 220 sur 200 du `viewBox`.
  function pick(event: MouseEvent<SVGSVGElement>) {
    if (!onPick) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * DIAGRAM_WIDTH;
    const y = ((event.clientY - box.top) / box.height) * DIAGRAM_HEIGHT;
    onPick({ x: tenth(Math.min(DIAGRAM_WIDTH, Math.max(0, x))), y: tenth(Math.min(DIAGRAM_HEIGHT, Math.max(0, y))) });
  }

  return (
    <svg
      viewBox={`0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`}
      className={`mx-auto h-auto w-full max-w-56 ${onPick ? "cursor-crosshair" : ""}`}
      // Décoratif sur la boutique ; cliquable dans le back-office, où il a un nom pour un lecteur d'écran.
      {...(onPick
        ? { role: "img", "aria-label": "Dessin de l'appareil : cliquer pour placer le point", onClick: pick }
        : { "aria-hidden": true })}
      focusable="false"
    >
      {OUTLINES[kind]}
      {/* Les surfaces d'abord : les petites pièces se posent dessus. */}
      {[...zones]
        .sort(([a], [b]) => Number(SURFACES.includes(b)) - Number(SURFACES.includes(a)))
        .map(([zone, { shape }]) => {
          const changed = replaced.includes(zone);
          const surface = SURFACES.includes(zone);
          return (
            <g key={zone}>
              {changed && !surface ? draw(shape, HALO) : null}
              {draw(shape, changed ? (surface ? SURFACE : CHANGED) : NORMAL)}
            </g>
          );
        })}
      {/* Deux défauts au même endroit (rayures et pixel mort) : un seul point. */}
      {[...new Set(defects)].map((zone) => {
        const dot = dotOf(zone);
        return dot ? <Mark key={zone} x={dot[0]} y={dot[1]} color="var(--gold)" /> : null;
      })}
      {replacedDots.map((dot) => (
        <Mark key={`part-${dot.x}-${dot.y}`} {...dot} color="var(--blue)" />
      ))}
      {defectDots.map((dot) => (
        <Mark key={`defect-${dot.x}-${dot.y}`} {...dot} color="var(--gold)" />
      ))}
      {intact
        ? INTACT_SPOTS[kind].map(([x, y]) => (
            <g key={`${x}-${y}`} data-intact="">
              <circle cx={x} cy={y} r={20} fill="var(--green)" fillOpacity={0.2} />
              <circle cx={x} cy={y} r={14} fill="var(--green)" />
              <path d={`M${x - 6.5} ${y} l4.5 4.5 l9 -9`} fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ))
        : null}
      {activeDot ? (
        <circle cx={activeDot.x} cy={activeDot.y} r={10} fill="none" stroke="var(--ink)" strokeWidth={2} strokeDasharray="3 2" />
      ) : null}
    </svg>
  );
}
