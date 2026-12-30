import type { CSSProperties } from "react";

// La couleur montrée, passée à la bombe derrière la photo de la page produit (30/12, demande de Mehdi : la même que derrière le neuf et
// l'occasion de la Boutique, à la place des néons). `viewer-neon` : la place des néons du hero, dont le socle et la photo tirent leur
// taille (utilities.css). Sa couleur vient du cadre (`tinted`).
export default function Spray() {
  return (
    <div aria-hidden="true" className="viewer-neon">
      <div className="spray" />
    </div>
  );
}

// À poser sur le cadre de la photo : la teinte de la pastille, pour la bombe et l'anneau du socle (30/12, idée de Mehdi). Inconnue,
// les deux sont gris (`--tint`, model-parade.css).
export const tinted = (tint: string | null) => ({ "data-tint": "", style: tint ? ({ "--tint": tint } as CSSProperties) : undefined });
