"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { SpecGlyph } from "@/components/ui/icons";
import NeonLines from "@/features/home/NeonLines";
import ColorPhoto from "./ColorPhoto";
import { modelHref } from "./colors";
import { specIcon } from "./series";
import { shortSpecs } from "./shortSpecs";
import type { SeriesDevice } from "@/types/api";

// Un modèle seul dans le grand bloc (24/12, idée de Mehdi) : à gauche son nom, sa photo dans toutes ses couleurs sur le socle aux
// néons, et ses caractéristiques ; à droite, la carte neuf et occasion (`children`). Sur téléphone, l'un sous l'autre.
export default function ModelMoment({
  device,
  series,
  rank,
  count,
  after,
  onOpen,
  children,
}: {
  device: SeriesDevice;
  // Le nom de sa série ; absent pour un appareil sans marque.
  series: string | undefined;
  // Sa place dans la série.
  rank: number;
  count: number;
  // La photo de la série qu'on vient de quitter : l'eau passe de l'une à l'autre.
  after: string | null;
  onOpen: (href: string) => void;
  children: ReactNode;
}) {
  const specs = device.specs ?? [];
  const href = modelHref(device.slug);
  return (
    <div className="moment" data-after={after ? "" : undefined}>
      <div className="moment-model" style={{ "--chars": device.name.length } as CSSProperties}>
        <div className="moment-head">
          <p className="moment-series">
            {series ? `Série ${series}` : device.maker}
            {count > 1 ? ` · ${rank} sur ${count}` : null}
          </p>
          {/* Le lien couvre aussi la photo : la page du modèle. */}
          <h3 className="moment-name">
            <Link href={href} onClick={() => onOpen(href)} className="moment-link">
              {device.name}
            </Link>
          </h3>
        </div>
        <div className="moment-photo">
          {device.image ? (
            <ColorPhoto
              key={after}
              src={device.image}
              before={after}
              from={0}
              sizes="(min-width: 1024px) 420px, 80vw"
              backdrop={
                <div className="viewer-neon">
                  <NeonLines id={`modele-${device.slug}`} halo />
                </div>
              }
            />
          ) : null}
        </div>
        {specs.length > 0 ? (
          <>
            <ul className="moment-specs">
              {specs.map(([key, value]) => (
                <li key={key}>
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
