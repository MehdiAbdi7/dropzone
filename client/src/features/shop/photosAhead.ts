import { getImageProps } from "next/image";
import { useEffect } from "react";
import { stagePhoto } from "@/features/home/stageLayout";

// La taille des photos d'une carte : demandées à une autre, elles seraient téléchargées deux fois.
export const CARD_SIZES = "(min-width: 640px) 330px, 46vw";

// Une photo demandée à l'adresse même qu'on affichera : elle sortira du cache.
export function request(src: string, sizes: string, priority: "low" | "auto" = "auto", sharp = true) {
  const { props } = getImageProps({ src: stagePhoto(src, sharp), alt: "", fill: true, sizes, unoptimized: src.endsWith(".svg") });
  const image = new window.Image();
  image.fetchPriority = priority;
  image.sizes = props.sizes ?? "";
  image.srcset = props.srcSet ?? "";
  image.src = props.src;
  return image;
}

// Toutes les couleurs de ce qu'on a sous les yeux, demandées d'avance (24/12, demande de Mehdi : le modèle affiché, pas tout le
// catalogue) : au premier clic sur un rond, la photo était demandée à ce moment-là et se faisait attendre. Sans priorité : elles
// passent après ce qu'on regarde. Pas pour qui économise ses données.
export function usePhotosAhead(shown: { colors?: { image?: string | null }[] }[]) {
  // Une adresse par ligne : le texte ne change que si les photos changent.
  const wanted = shown.flatMap(({ colors = [] }) => colors.flatMap(({ image }) => image || [])).join("\n");

  useEffect(() => {
    if (!wanted || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    // Une photo qui ne vient pas sera redemandée à l'affichage.
    for (const src of wanted.split("\n")) request(src, CARD_SIZES, "low");
  }, [wanted]);
}
