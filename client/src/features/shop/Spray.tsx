import type { CSSProperties } from "react";

// La couleur montrée, passée à la bombe derrière la photo de la page produit (30/12, demande de Mehdi : la même que derrière le neuf et
// l'occasion de la Boutique, à la place des néons). `viewer-neon` : la place des néons du hero, dont le socle et la photo tirent leur
// taille (utilities.css). `tint` : la teinte de la pastille ; inconnue, la peinture est grise (`--tint`, model-parade.css).
export default function Spray({ tint }: { tint: string | null }) {
  return (
    <div aria-hidden="true" className="viewer-neon">
      <div className="spray" style={tint ? ({ "--tint": tint } as CSSProperties) : undefined} />
    </div>
  );
}
