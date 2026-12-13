"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { keptPhoto } from "@/lib/offline/photos";

// Une photo du comptoir (09/12) : affichage normal, et si elle ne charge pas (réseau coupé), la copie gardée sur le
// téléphone (lib/offline/photos.ts), sans passer par le service worker. La copie est lue sous la même adresse que `src`.
export default function KeptImage({ src, alt, unoptimized, onError, ...props }: Omit<ImageProps, "src"> & { src: string }) {
  // L'adresse temporaire (blob:) de la copie, avec la photo à laquelle elle appartient : `src` peut changer.
  const [copy, setCopy] = useState<{ src: string; url: string } | null>(null);
  const shown = copy?.src === src ? copy.url : null;
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // L'adresse temporaire est rendue à la mémoire quand elle est remplacée ou que l'image disparaît.
  useEffect(() => {
    if (!copy) return;
    return () => URL.revokeObjectURL(copy.url);
  }, [copy]);

  return (
    <Image
      {...props}
      alt={alt}
      src={shown ?? src}
      // Une adresse blob: ne passe pas par l'optimiseur de Next.
      unoptimized={shown !== null || unoptimized}
      onError={(event) => {
        onError?.(event);
        if (shown) return;
        // La copie est gardée sous l'adresse sans recadrage (lib/offline/catalog.ts).
        keptPhoto(src.replace("/e_trim/", "/"))
          .then((photo) => {
            if (photo && mounted.current) setCopy({ src, url: URL.createObjectURL(photo) });
          })
          .catch((error) => console.warn("[hors ligne] copie de la photo illisible :", error));
      }}
    />
  );
}
