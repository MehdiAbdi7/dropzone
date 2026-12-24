"use client";

import { getImageProps } from "next/image";
import { type ReactNode, useEffect, useState } from "react";
import StandPhoto from "@/components/ui/StandPhoto";
import { stagePhoto } from "@/features/home/stageLayout";
import ColorRipple from "./ColorRipple";

// La même adresse que celle de `StandPhoto` : la photo préparée ici sort du cache au lieu d'être chargée deux fois.
async function ready(src: string, sizes: string): Promise<HTMLImageElement> {
  const { props } = getImageProps({ src: stagePhoto(src), alt: "", fill: true, sizes, unoptimized: src.endsWith(".svg") });
  const image = new window.Image();
  image.sizes = props.sizes ?? "";
  image.srcset = props.srcSet ?? "";
  image.src = props.src;
  await image.decode();
  return image;
}

// La photo d'une carte de résultats, sur son socle (24/12, demande de Mehdi) : elle change avec le rond choisi, avec la même eau que
// la page des couleurs. La nouvelle photo se charge d'abord, l'ancienne reste en attendant : la carte n'est jamais vide. `from` : de
// quel côté part l'onde, de -0.5 à gauche à 0.5 à droite. `before` : la photo qu'elle remplace dès son arrivée (une autre série).
export default function ColorPhoto({ src, before: first, from, sizes, backdrop }: { src: string; before?: string | null; from: number; sizes: string; backdrop?: ReactNode }) {
  const [shown, setShown] = useState(first ?? src);
  const [water, setWater] = useState<{ src: string; before: HTMLImageElement; after: HTMLImageElement; from: number } | null>(null);

  useEffect(() => {
    if (src === shown) return;
    // Un autre rond choisi pendant le chargement : cette photo arrive trop tard, on ne la montre pas.
    let late = false;
    const show = (next: typeof water) => {
      if (late) return;
      setWater(next);
      setShown(src);
    };
    Promise.all([ready(shown, sizes), ready(src, sizes)]).then(
      ([before, after]) => {
        const still = !before.naturalWidth || !after.naturalWidth || matchMedia("(prefers-reduced-motion: reduce)").matches;
        show(still ? null : { src, before, after, from });
      },
      () => show(null),
    );
    return () => {
      late = true;
    };
  }, [src, shown, from, sizes]);

  return <StandPhoto src={shown} alt="" sizes={sizes} eager backdrop={backdrop} cover={water ? <ColorRipple key={water.src} {...water} onDone={() => setWater(null)} /> : null} />;
}
