// Les traits de néon, comme sur les bannières de DropZone : bleus à gauche, rouges à droite, dans le sens du
// logo (23/12, demande de Mehdi : ils étaient à l'inverse). Du
// SVG plutôt qu'une image : quelques centaines d'octets, net à toutes les tailles. Le filtre
// `glow` floute une copie du trait et la pose dessous, d'où le halo.
// `id` doit être unique sur la page : c'est le nom du filtre, que chaque dessin référence.
import { LEFT_PATHS, RIGHT_PATHS } from "./neonPaths";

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
