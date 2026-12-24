"use client";

import { getImageProps } from "next/image";
import { useEffect, useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import StandPhoto from "@/components/ui/StandPhoto";
import { stagePhoto } from "@/features/home/stageLayout";

// La photo prête à être peinte. La même adresse que celle qu'on affichera : elle sortira du cache au lieu d'être chargée deux fois.
async function ready(src: string, sizes: string) {
  const { props } = getImageProps({ src: stagePhoto(src), alt: "", fill: true, sizes, unoptimized: src.endsWith(".svg") });
  const image = new window.Image();
  image.sizes = props.sizes ?? "";
  image.srcset = props.srcSet ?? "";
  image.src = props.src;
  await image.decode();
}

// La photo d'une carte de résultats, sur son socle (24/12, demande de Mehdi) : elle change avec le rond choisi. La nouvelle couleur
// balaie l'ancienne en un quart de seconde (`color-enters`, color-viewer.css), du côté où l'on va dans les ronds ; elle remplace
// l'effet d'eau, trop long quand on essaie plusieurs couleurs. L'ancienne photo reste dessous : la carte n'est jamais vide.
// `index` : le rang de la couleur.
export default function ColorPhoto({ src, index, sizes }: { src: string; index: number; sizes: string }) {
  const [photo, setPhoto] = useState<{ src: string; index: number; old: string | null; side: "left" | "right" }>({ src, index, old: null, side: "right" });

  useEffect(() => {
    if (src === photo.src) return;
    // Un autre rond choisi pendant le chargement : cette photo arrive trop tard, on ne la montre pas.
    let late = false;
    const show = () => {
      if (!late) setPhoto({ src, index, old: photo.src, side: index < photo.index ? "left" : "right" });
    };
    ready(src, sizes).then(show, show);
    return () => {
      late = true;
    };
  }, [src, index, sizes, photo]);

  // `key` : chaque photo garde son élément. Celle qui arrive devient celle qui reste, sans se recharger.
  const layer = (one: string, className: string) => (
    <div key={one} className={`absolute inset-0 ${className}`} data-side={photo.side}>
      <ProductImage src={stagePhoto(one)} alt="" sizes={sizes} eager className="" />
    </div>
  );
  return (
    <StandPhoto
      src={null}
      alt=""
      sizes={sizes}
      fallback={
        <>
          {photo.old ? layer(photo.old, "color-leaves") : null}
          {layer(photo.src, photo.old ? "color-enters" : "")}
        </>
      }
    />
  );
}
