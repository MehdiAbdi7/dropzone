// Les traits de néon, comme sur les bannières de DropZone : bleus à gauche, rouges à droite, dans le sens du
// logo (23/12, demande de Mehdi : ils étaient à l'inverse). Du
// SVG plutôt qu'une image : quelques centaines d'octets, net à toutes les tailles. Le filtre
// `glow` floute une copie du trait et la pose dessous, d'où le halo.
// `id` doit être unique sur la page : c'est le nom du filtre, que chaque dessin référence.
import type { CSSProperties } from "react";

// Les bandes de décor sont découpées à leur largeur : sans fondu, les traits s'arrêtent net au
// bord et on voit « un morceau collé sur le côté » (remarque de Mehdi, 25/11). Le masque les
// laisse pleins côté écran et les dissout vers le contenu, comme sur les catégories. Partagé par
// « Notre sélection » de l'accueil et le fond des pages du parcours d'achat (ShopBackdrop).
export function fadeToward(direction: "left" | "right"): CSSProperties {
  const mask = `linear-gradient(to ${direction}, #000 0%, #000 40%, transparent 100%)`;
  return { maskImage: mask, WebkitMaskImage: mask };
}

// Les traits, dans le repère 600 × 480 du socle. Les bleus débordent à gauche (x négatifs), les
// rouges à droite (au-delà de 600) : posés derrière le socle, ils sortent du cadre comme sur les
// bannières. Partagés par le socle (NeonLines) et les bords d'une section (NeonSides).
const LEFT_PATHS = [
  "M-40 70 100 210v110",
  "M-60 190 50 300h110",
  "M40 -20 230 170",
  "M-30 390 90 270",
  "M10 500 150 360h70",
];
const RIGHT_PATHS = [
  "M640 70 500 210v110",
  "M660 190 550 300H440",
  "M560 -20 370 170",
  "M650 330a150 150 0 0 0-150 150",
  "M590 500 450 360h-70",
];
const MOBILE_LOWER_LEFT_PATHS = ["M-55 345 15 415", "M-45 445 25 515"];
const MOBILE_LOWER_RIGHT_PATHS = ["M655 345 585 415", "M645 445 575 515"];

// `halo` (19/12, demande de Mehdi, le hero) : un second flou, large, sous le premier, pour que les traits éclairent
// autour d'eux. Il est fusionné deux fois pour rester visible, et la zone du filtre est agrandie pour ne pas le couper.
function Glow({ id, halo = false }: { id: string; halo?: boolean }) {
  const region = halo ? { x: "-50%", y: "-50%", width: "200%", height: "200%" } : { x: "-20%", y: "-20%", width: "140%", height: "140%" };
  return (
    <defs>
      <filter id={id} {...region}>
        <feGaussianBlur stdDeviation="5" result="blur" />
        {halo ? <feGaussianBlur in="SourceGraphic" stdDeviation="16" result="wide" /> : null}
        <feMerge>
          {halo ? (
            <>
              <feMergeNode in="wide" />
              <feMergeNode in="wide" />
            </>
          ) : null}
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

const STROKE = {
  fill: "none",
  strokeWidth: 3,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function Strokes({
  paths,
  color,
  opacity,
  glow,
}: {
  paths: string[];
  color: string;
  opacity: number;
  glow: string;
}) {
  return (
    <g stroke={color} filter={`url(#${glow})`} opacity={opacity}>
      {paths.map((d) => (
        // pathLength : chaque trait « mesure » 1, quelle que soit sa vraie longueur, pour le dessiner à l'ouverture (hero-intro.css).
        <path key={d} d={d} pathLength={1} />
      ))}
    </g>
  );
}

// La lumière qui sort de chaque trait (22/12, demande de Mehdi) : le même dessin en plus épais et flou, avec un cœur presque
// blanc comme un tube à pleine puissance. Posée sur les traits, elle n'apparaît qu'au moment où ils s'allument : le CSS
// n'anime que l'opacité de ce calque (hero-intro.css), le flou est dessiné une seule fois. Même dessin dans public/neon-card.svg.
const LIGHTS = [
  { side: "left", paths: LEFT_PATHS, color: "#3358ff", core: "#c3d2ff" },
  { side: "right", paths: RIGHT_PATHS, color: "#ff2e4d", core: "#ffc2ca" },
];

function NeonLight({ id }: { id: string }) {
  const filter = `neon-light-${id}`;
  return (
    <svg
      viewBox="0 0 600 480"
      className="neon-light pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      {...STROKE}
      aria-hidden="true"
    >
      <defs>
        <filter id={filter} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" result="near" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="22" result="far" />
          <feMerge>
            <feMergeNode in="far" />
            <feMergeNode in="far" />
            <feMergeNode in="near" />
          </feMerge>
        </filter>
      </defs>
      {LIGHTS.map(({ side, paths, color, core }) => (
        <g key={color}>
          <path d={paths.join("")} className="neon-halo" stroke={color} strokeWidth={11} filter={`url(#${filter})`} />
          <path d={paths.join("")} className="neon-core" data-side={side} stroke={core} strokeWidth={2.5} />
        </g>
      ))}
    </svg>
  );
}

// Derrière le socle (hero, bandeau des affaires) : les deux couleurs dans un seul dessin.
export default function NeonLines({ id, halo = false }: { id: string; halo?: boolean }) {
  const glow = `neon-glow-${id}`;
  return (
    <>
      <svg
        viewBox="0 0 600 480"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        {...STROKE}
        aria-hidden="true"
      >
        <Glow id={glow} halo={halo} />
        <Strokes paths={LEFT_PATHS} color="#3358ff" opacity={0.85} glow={glow} />
        <Strokes paths={RIGHT_PATHS} color="#ff2e4d" opacity={0.75} glow={glow} />
      </svg>
      {halo ? <NeonLight id={id} /> : null}
    </>
  );
}

// Sur les bords d'une section (les catégories de l'accueil, 11/11) : les mêmes traits, mais
// séparés, les bleus collés au bord gauche, les rouges au bord droit, pour encadrer le contenu
// sans passer dessous. Chaque côté ne montre que sa moitié du repère (`viewBox`), à la hauteur de
// la section. Sur téléphone, certaines sections les affichent plus discrètement en arrière-plan.
// `neon-sides` : la classe par laquelle la pulsation de lumière trouve ces traits (hero-intro.css).
// `mobileTop` (18/12, demande de Mehdi : « trop encombrant derrière les catégories et la sélection ») : sur
// téléphone, les traits ne couvrent plus toute la hauteur de la section, ils restent en haut, autour du titre,
// et se dissolvent vers le bas (masque) : les cartes et le défilement des produits sont sur un fond propre.
// À partir de `sm`, rien ne change.
// Les classes sont écrites en entier (et non assemblées avec une variable) : Tailwind ne génère que ce qu'il lit tel quel dans le code.
export function NeonSides({
  id,
  side = "both",
  mobile = false,
  mobileTop = false,
  extendMobile = false,
}: {
  id: string;
  side?: "both" | "left" | "right";
  mobile?: boolean;
  mobileTop?: boolean;
  extendMobile?: boolean;
}) {
  const glow = `neon-glow-${id}`;
  const sideClass =
    "pointer-events-none absolute inset-y-0 aspect-[300/520] h-full";
  let wrapperClass = "neon-sides hidden sm:block";
  if (mobileTop) {
    // Le masque dissout aussi le haut (sur téléphone et au-delà) : la section est coupée à son bord, et des traits qui
    // commençaient pile sur ce bord faisaient une ligne dure avec le hero juste au-dessus (18/12).
    wrapperClass =
      "neon-sides pointer-events-none absolute z-0 max-sm:inset-x-0 max-sm:top-0 max-sm:h-44 max-sm:opacity-45 max-sm:[mask-image:linear-gradient(to_bottom,transparent,#000_30%,#000_45%,transparent)] max-sm:[-webkit-mask-image:linear-gradient(to_bottom,transparent,#000_30%,#000_45%,transparent)] sm:inset-0 sm:[mask-image:linear-gradient(to_bottom,transparent,#000_14%)] sm:[-webkit-mask-image:linear-gradient(to_bottom,transparent,#000_14%)]";
  } else if (mobile) {
    wrapperClass =
      "neon-sides pointer-events-none absolute inset-0 z-0 opacity-30 sm:opacity-100";
  }
  return (
    <div aria-hidden="true" className={wrapperClass}>
      {side !== "right" ? (
        <svg
          viewBox="-60 -20 300 520"
          className={`${sideClass} left-0`}
          preserveAspectRatio="xMinYMid meet"
          {...STROKE}
        >
          <Glow id={glow} />
          <Strokes paths={LEFT_PATHS} color="#3358ff" opacity={0.85} glow={glow} />
          {extendMobile ? (
            <g className="sm:hidden">
              <Strokes
                paths={MOBILE_LOWER_LEFT_PATHS}
                color="#3358ff"
                opacity={0.85}
                glow={glow}
              />
            </g>
          ) : null}
        </svg>
      ) : null}
      {side !== "left" ? (
        <svg
          viewBox="360 -20 300 520"
          className={`${sideClass} right-0`}
          preserveAspectRatio="xMaxYMid meet"
          {...STROKE}
        >
          <Glow id={`${glow}-droite`} />
          <Strokes
            paths={RIGHT_PATHS}
            color="#ff2e4d"
            opacity={0.75}
            glow={`${glow}-droite`}
          />
          {extendMobile ? (
            <g className="sm:hidden">
              <Strokes
                paths={MOBILE_LOWER_RIGHT_PATHS}
                color="#ff2e4d"
                opacity={0.75}
                glow={`${glow}-droite`}
              />
            </g>
          ) : null}
        </svg>
      ) : null}
    </div>
  );
}
