"use client";

import { type CSSProperties, type ReactNode, useState } from "react";
import { CloseIcon, SpecGlyph } from "@/components/ui/icons";
import StandPhoto from "@/components/ui/StandPhoto";
import NeonLines from "@/features/home/NeonLines";
import { specIcon } from "./series";
import { shortSpecs } from "./shortSpecs";
import { isSoldOut, type Match } from "./deviceSearch";

// Un modèle seul dans le grand bloc (24/12, idée de Mehdi) : à gauche son nom, sa photo dans toutes ses couleurs sur le socle aux
// néons, et ses caractéristiques ; à droite, la carte neuf et occasion (`children`). Sur téléphone, l'un sous l'autre.
export default function ModelMoment({
  device,
  series,
  rank,
  count,
  children,
}: {
  device: Match;
  // Le nom de sa série ; absent pour un appareil sans marque.
  series: string | undefined;
  // Sa place parmi les modèles où mènent les flèches.
  rank: number;
  count: number;
  children: ReactNode;
}) {
  const specs = device.specs ?? [];
  const soldOut = isSoldOut(device);
  // Largeur sur hauteur de sa photo : 8 téléphones côte à côte demandent un socle plus large (model-parade.css). Lue sur la photo
  // elle-même, dès qu'elle est chargée.
  const [ratio, setRatio] = useState(1);
  function measure(photo: HTMLDivElement | null) {
    const image = photo?.querySelector("img");
    if (image?.naturalWidth) setRatio(Math.round((image.naturalWidth / image.naturalHeight) * 100) / 100);
  }
  return (
    <div className="moment" data-sold-out={soldOut ? "" : undefined} style={{ "--ratio": ratio } as CSSProperties}>
      <div className="moment-model" style={{ "--chars": device.name.length } as CSSProperties}>
        <div className="moment-head">
          <p className="moment-series">
            {[count > 1 ? `${rank} sur ${count}` : null, series ? `Série ${series}` : device.maker].filter(Boolean).join(" · ")}
          </p>
          {/* Pas de lien (24/12, demande de Mehdi) : on ouvre un neuf ou une occasion, par sa carte. */}
          <h3 className="moment-name">{device.name}</h3>
        </div>
        <div ref={measure} className="moment-photo" onLoadCapture={(event) => measure(event.currentTarget)}>
          {device.image ? (
            <StandPhoto
              src={device.image}
              alt=""
              sizes="(min-width: 1024px) 420px, 80vw"
              eager
              backdrop={
                <div className="viewer-neon">
                  <NeonLines id={`modele-${device.slug}`} halo />
                </div>
              }
            />
          ) : null}
          {soldOut ? (
            <p className="sold-out">
              <CloseIcon size={16} />
              Pas disponible
            </p>
          ) : null}
        </div>
        {specs.length > 0 ? (
          <>
            <ul className="moment-specs">
              {specs.map(([key, value]) => (
                <li key={key} data-key={key}>
                  <SpecGlyph icon={specIcon(key)} size={18} />
                  <p>
                    <span>{key}</span>
                    {value}
                  </p>
                </li>
              ))}
            </ul>
            {/* La même chose en court, quand la place manque : une seule des deux listes s'affiche. */}
            <ul className="moment-short">
              {shortSpecs(specs).map(({ key, label, value }) => (
                <li key={key}>
                  <SpecGlyph icon={specIcon(key)} size={15} />
                  <b>{value}</b>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
      {children}
    </div>
  );
}
