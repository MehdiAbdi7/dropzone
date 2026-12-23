import { useId } from "react";

// Ce qu'on voit au Comptoir tant que rien n'est choisi (23/12, demande de Mehdi) : pas de socle ni de faux produit, un
// dessin aux couleurs de la marque. `scan` : le code-barres que la douchette attend ; `device` : l'appareil que le client
// rend. Le socle n'arrive qu'avec un vrai produit.
export default function ScanArt({ kind = "scan" }: { kind?: "scan" | "device" }) {
  // Un identifiant par dessin : deux viseurs sur la même page ne doivent pas partager leur dégradé.
  const gradient = useId();
  const paint = `url(#${gradient})`;

  return (
    <svg className="scan-art" viewBox="0 0 200 140" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="190" y2="0">
          <stop offset="0" stopColor="var(--brand-blue)" />
          <stop offset="0.5" stopColor="var(--brand-violet)" />
          <stop offset="1" stopColor="var(--brand-red)" />
        </linearGradient>
      </defs>
      {kind === "scan" ? (
        <>
          {/* Les quatre coins du viseur, les barres et le trait de lecture. */}
          <g fill="none" stroke={paint} strokeWidth="4" strokeLinecap="round">
            <path d="M14 38V24a12 12 0 0 1 12-12h14" />
            <path d="M160 12h14a12 12 0 0 1 12 12v14" />
            <path d="M186 102v14a12 12 0 0 1-12 12h-14" />
            <path d="M40 128H26a12 12 0 0 1-12-12v-14" />
          </g>
          <path className="scan-art-shape" d={BARS} />
          <path className="scan-art-beam" d="M32 70H168" stroke={paint} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          {/* L'appareil du client, et la flèche qui le fait revenir au magasin. */}
          <g className="scan-art-line" fill="none" strokeWidth="4" strokeLinecap="round">
            <rect x="100" y="18" width="58" height="104" rx="13" />
            <path d="M119 29h20" />
          </g>
          <g className="scan-art-arrow" fill="none" stroke={paint} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M42 46h24a24 24 0 0 1 24 24" />
            <path d="M74 56l16 16 16-16" />
          </g>
        </>
      )}
    </svg>
  );
}

// Les barres : position et largeur de chacune, écrites une fois en un seul tracé.
const BARS = [
  [50, 5], [59, 2], [65, 8], [77, 3], [84, 3], [91, 7], [102, 2], [108, 5], [117, 9], [130, 2], [136, 4], [144, 6],
]
  .map(([x, width]) => `M${x} 42h${width}v56h-${width}z`)
  .join("");
