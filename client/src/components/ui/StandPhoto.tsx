import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { stagePhoto } from "@/features/home/stageLayout";
import PhotoSpinner from "./PhotoSpinner";
import ProductImage from "./ProductImage";

// Le socle : le flanc et le dessus sont dessinés en CSS (utilities.css) ; à l'intérieur, la lumière qui sort du cercle rouge
// et bleu, au rythme des néons (22/12).
export function Plinth() {
  return (
    <div aria-hidden="true" className="stage-plinth">
      <div className="plinth-mirror" />
      <div className="plinth-light" />
    </div>
  );
}

// Le socle du hero en petit, pour un seul produit (18/12) : le halo, le flanc et le dessus bordé de rouge et de bleu.
export function Stand() {
  return (
    <>
      <div aria-hidden="true" className="stage-halo" />
      <Plinth />
    </>
  );
}

// La photo d'un produit posée sur le socle (18/12, demande de Mehdi : des socles partout). La photo est recadrée
// (stagePhoto) pour que le bas de l'appareil tombe sur le socle, sans le vide autour du détourage. Le cadre parent doit
// être placé (`relative`) et avoir une taille : le socle la suit (voir `.stand` dans components.css). `backdrop` : un
// décor derrière le socle et la photo (les néons du bandeau des occasions). `plinth={false}` : la même photo, sans socle
// (étapes des modèles et de l'état dans la Boutique, 20/12). `fallback` : ce qui prend la place de la photo. `sharp` : une photo
// montrée en petit, accentuée (stagePhoto). `waiting` : une autre photo est attendue (PhotoSpinner). `shape` : largeur sur hauteur de l'appareil, pour un cadre qui en dépend (model-parade.css).
export default function StandPhoto({
  src,
  fallback,
  backdrop,
  plinth = true,
  sharp,
  shape,
  waiting,
  ...props
}: Omit<ComponentProps<typeof ProductImage>, "src"> & { src: string | null; fallback?: ReactNode; backdrop?: ReactNode; plinth?: boolean; sharp?: boolean; shape?: number; waiting?: boolean }) {
  return (
    <div className={plinth ? "stand" : "stand stand-bare"}>
      {backdrop}
      {plinth ? <Stand /> : null}
      <div className="stand-photo" style={shape ? ({ "--shape": shape } as CSSProperties) : undefined}>
        {src ? <ProductImage {...props} src={stagePhoto(src, sharp)} /> : fallback}
        <PhotoSpinner busy={waiting} />
      </div>
    </div>
  );
}
