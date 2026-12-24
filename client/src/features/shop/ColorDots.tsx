"use client";

import { type KeyboardEvent, type RefObject, useRef } from "react";
import { type Palette, swatchOf } from "@/config/colors";
import { wrapIndex } from "./colorViewerRules";

// Les ronds de couleur : ceux de la page des couleurs, et en petit ceux des cartes de résultats (24/12, demande de Mehdi : exactement
// les mêmes). Une couleur qu'on n'a pas est barrée, mais elle se regarde. Au clavier, les flèches passent de l'une à l'autre.
export default function ColorDots({
  colors,
  current,
  palette,
  label = "Couleur",
  dots,
  onPick,
}: {
  // `count` : le nombre de variantes de cette couleur, sur le rond, façon notification (18/12).
  colors: { name: string; off: boolean; count?: number }[];
  current: number;
  palette: Palette;
  label?: string;
  // Les boutons, pour qui doit y remettre le clavier (la page des couleurs).
  dots?: RefObject<(HTMLButtonElement | null)[]>;
  onPick: (index: number) => void;
}) {
  const own = useRef<(HTMLButtonElement | null)[]>([]);
  const buttons = dots ?? own;

  function onKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = wrapIndex(colors.length, current, event.key === "ArrowRight" ? 1 : -1);
    onPick(next);
    buttons.current[next]?.focus();
  }

  return (
    <div className="viewer-dots" role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {colors.map(({ name, off, count = 0 }, index) => (
        <button
          key={name}
          ref={(element) => {
            buttons.current[index] = element;
          }}
          type="button"
          role="radio"
          aria-checked={index === current}
          aria-label={`${name}${off ? ", indisponible" : ""}${count ? `, ${count} variante${count > 1 ? "s" : ""}` : ""}`}
          title={name}
          tabIndex={index === Math.max(0, current) ? 0 : -1}
          data-dim={off ? "" : undefined}
          className="viewer-dot"
          style={{ backgroundColor: swatchOf(name, palette) ?? "#888888" }}
          onClick={() => onPick(index)}
        >
          {count > 0 ? (
            <span className="viewer-dot-count" aria-hidden="true">
              {count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
