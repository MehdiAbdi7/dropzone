"use client";

import { Children, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import EdgeHint from "@/components/ui/EdgeHint";
import { usePosterFit } from "./usePosterFit";

// Les modèles d'une affiche, qu'on fait glisser de gauche à droite : sur téléphone, un à la fois ; sur ordinateur, trois à la
// fois pour une série (`slider`), tous de la même taille, même quand il n'y en a qu'un ou deux. Une flèche de chaque côté, seulement s'il reste un modèle par là : elle avance d'un seul modèle.
// (14/12, demande de Mehdi : la liste déroulante et le compteur de l'ordinateur sont retirés, et la série s'ouvre sur les
// trois premiers au lieu d'un seul au centre.) Le choix Neuf / Occasion (`columns`) reste en deux colonnes.
export default function PosterSlider({
  names,
  layout,
  pair: pairOnPhone = false,
  children,
}: {
  names: string[];
  layout: "columns" | "slider";
  // Deux cartes côte à côte sur téléphone, sans glissement : le choix Neuf / Occasion (18/12).
  pair?: boolean;
  children: ReactNode;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  // Toute l'affiche dans la fenêtre sur ordinateur : la photo s'ajuste à la place qui reste (usePosterFit).
  usePosterFit(trackRef);
  // Le premier modèle visible, et s'il en reste après les derniers visibles.
  const [index, setIndex] = useState(0);
  const [more, setMore] = useState(true);
  const items = Children.toArray(children);
  const count = items.length;
  const many = count > 1;
  const window3 = layout === "slider";
  const pair = pairOnPhone && count === 2;

  // Tout suit le défilement : la position divisée par la largeur d'un pas.
  useEffect(() => {
    const track = trackRef.current;
    if (!track || !many) {
      return;
    }
    const update = () => {
      const [first, second] = track.children as HTMLCollectionOf<HTMLElement>;
      const step = second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
      setIndex(Math.max(0, Math.min(count - 1, Math.round(track.scrollLeft / step))));
      // Sur le dernier modèle et non sur la fin du défilement : la lueur d'une photo dépasse un peu, la piste est plus longue.
      const last = track.children[count - 1] as HTMLElement;
      setMore(last.offsetLeft + last.offsetWidth > track.scrollLeft + track.clientWidth + 2);
    };
    update();
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      track.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [count, many]);

  function goTo(target: number) {
    const track = trackRef.current;
    const item = track?.children[target] as HTMLElement | undefined;
    const first = track?.children[0] as HTMLElement | undefined;
    if (!track || !item || !first) {
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: item.offsetLeft - first.offsetLeft, behavior: reduced ? "auto" : "smooth" });
  }

  // En colonnes (ordinateur), tout est déjà visible : les flèches ne servent qu'au téléphone.
  const arrows = window3 ? "" : "md:hidden";

  return (
    <div className={`poster-frame relative ${window3 ? "poster-frame-window" : ""}`}>
      <ul
        ref={trackRef}
        className={`poster-track ${window3 ? "poster-track-window" : "poster-track-fit"} ${many ? "" : "poster-track-single"} ${pair ? "poster-track-pair" : ""}`}
        style={{ "--cols": count } as CSSProperties}
      >
        {items.map((item, i) => (
          <li key={names[i]} data-active={i === index ? "true" : undefined} className={many ? "poster-slide" : "poster-single"}>
            {item}
          </li>
        ))}
        {many && !pair ? <li aria-hidden="true" className="poster-spacer" /> : null}
      </ul>
      {/* Plus de morceau du voisin qui dépasse sur téléphone (02/12) : la flèche dit qu'il y a un autre modèle de ce côté. */}
      {many && !pair && index > 0 ? <EdgeHint side="left" onClick={() => goTo(index - 1)} label="Modèle précédent" className={arrows} /> : null}
      {many && !pair && more ? <EdgeHint side="right" onClick={() => goTo(index + 1)} label="Modèle suivant" className={arrows} /> : null}
    </div>
  );
}
