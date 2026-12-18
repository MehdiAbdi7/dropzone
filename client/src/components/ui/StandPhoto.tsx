import type { ComponentProps, ReactNode } from "react";
import { stagePhoto } from "@/features/home/stageLayout";
import ProductImage from "./ProductImage";

// Le socle du hero en petit, pour un seul produit (18/12) : le halo, le flanc et le dessus bordé de rouge et de bleu.
export function Stand() {
  return (
    <>
      <div aria-hidden="true" className="stage-halo" />
      <div aria-hidden="true" className="stage-plinth" />
    </>
  );
}

// La photo d'un produit posée sur le socle (18/12, demande de Mehdi : des socles partout). La photo est recadrée
// (stagePhoto) pour que le bas de l'appareil tombe sur le socle, sans le vide autour du détourage. Le cadre parent doit
// être placé (`relative`) et avoir une taille : le socle la suit (voir `.stand` dans components.css). `backdrop` : un
// décor derrière le socle et la photo (les néons du bandeau des occasions).
export default function StandPhoto({
  src,
  fallback,
  backdrop,
  ...props
}: Omit<ComponentProps<typeof ProductImage>, "src"> & { src: string | null; fallback?: ReactNode; backdrop?: ReactNode }) {
  return (
    <div className="stand">
      {backdrop}
      <Stand />
      <div className="stand-photo">{src ? <ProductImage {...props} src={stagePhoto(src)} /> : fallback}</div>
    </div>
  );
}
