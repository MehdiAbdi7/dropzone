"use client";

import { type CSSProperties, type ReactNode, useState } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import { CheckIcon, CloseIcon, SpecGlyph } from "@/components/ui/icons";
import StandPhoto from "@/components/ui/StandPhoto";
import { brandLook, withoutBrand } from "@/config/brandLogos";
import { formatPrice } from "@/lib/format";
import type { ProductKind } from "@/types/api";
import { realSize } from "./realSize";
import { kindIcon } from "./colors";
import { specIcon } from "./series";
import { shortSpecs } from "./shortSpecs";
import UsageBadges from "./TierBadge";
import { availableIn, type Match } from "./deviceSearch";

// Un modèle seul dans le grand bloc (24/12, idée de Mehdi) : à gauche son nom, sa photo dans toutes ses couleurs sur le socle, sans
// traits de néon derrière (25/12, demande de Mehdi), et ses caractéristiques ; à droite, la carte neuf et occasion (`children`). Sur
// téléphone, l'un sous l'autre.
const STATE_INKS: Record<string, string> = { neuf: "text-blue-ink", occasion: "text-red-ink" };

export default function ModelMoment({
  device,
  kind,
  series,
  rank,
  count,
  children,
}: {
  device: Match;
  kind: ProductKind;
  // Le nom de sa série ; absent pour un appareil sans marque.
  series: string | undefined;
  // Sa place parmi les modèles où mènent les boutons « Précédent » et « Suivant ».
  rank: number;
  count: number;
  children: ReactNode;
}) {
  // L'usage d'un PC a sa bande sous les caractéristiques : dans une colonne, ses pastilles étaient à l'étroit.
  const short = shortSpecs(device.specs ?? [], device.name, kind === "laptop")
    .filter(({ key }) => key !== "Usage");
  const usage = device.specs?.find(([name]) => name === "Usage")?.[1];
  const available = availableIn(device);
  const lowest = Math.min(...device.offers.map(({ price }) => price));
  // Le logo de sa marque à côté du nom ; un logo écrit en toutes lettres (SAMSUNG) n'a pas besoin du même mot derrière lui.
  const look = brandLook(device.brand ?? "");
  const name = look?.named && device.maker ? withoutBrand(device.name, device.maker) : device.name;
  // Largeur sur hauteur de sa photo : 8 téléphones côte à côte demandent un socle plus large (model-parade.css). Lue sur la photo
  // elle-même, dès qu'elle est chargée.
  const [ratio, setRatio] = useState(1);
  function measure(photo: HTMLDivElement | null) {
    const image = photo?.querySelector("img");
    if (image?.naturalWidth) setRatio(Math.round((image.naturalWidth / image.naturalHeight) * 100) / 100);
  }
  return (
    <div className="moment" style={{ "--ratio": ratio, "--size": realSize(device, kind) } as CSSProperties}>
      <div className="moment-model" style={{ "--chars": name.length } as CSSProperties}>
        <div className="moment-head" data-brand={look ? device.brand : undefined} style={look ? ({ "--wide": look.wide } as CSSProperties) : undefined}>
          <BrandLogo name={device.brand ?? ""} />
          <p className="moment-series">
            {[count > 1 ? `${rank} sur ${count}` : null, series ? `Série ${series}` : device.maker].filter(Boolean).join(" · ")}
          </p>
          {/* Pas de lien (24/12, demande de Mehdi) : on ouvre un neuf ou une occasion, par sa carte. */}
          <h3 className="moment-name">
            {name === device.name ? null : <span className="sr-only">{device.maker} </span>}
            {name}
          </h3>
        </div>
        <div ref={measure} className="moment-photo" onLoadCapture={(event) => measure(event.currentTarget)}>
          {/* Sans photo du modèle, le même dessin que sur les cartes d'à côté : la place n'a pas l'air vide. */}
          <StandPhoto src={device.image ?? kindIcon(kind)} alt="" sizes="(min-width: 1024px) 420px, 80vw" eager sharp />
          {available ? (
            <p className="in-stock">
              <CheckIcon size={14} />
              {/* « neuf » en bleu et « occasion » en rouge, comme partout (26/12, demande de Mehdi). Un seul <span> : sans lui,
                  l'écart de la mention s'ajouterait entre les mots. */}
              <span>
                {available.split(/(neuf|occasion)/).map((part) =>
                  STATE_INKS[part] ? (
                    <span key={part} className={STATE_INKS[part]}>
                      {part}
                    </span>
                  ) : (
                    part
                  ),
                )}
                {/* Sur téléphone et tablette debout, les cartes et leurs prix sont plus bas que l'écran (31/12). */}
                {device.offers.length > 0 ? (
                  <span className="moment-price">
                    {" · "}
                    {device.offers.some(({ price }) => price !== lowest) ? "dès " : null}
                    <b>{formatPrice(lowest)}</b>
                  </span>
                ) : null}
              </span>
            </p>
          ) : (
            <p className="sold-out">
              <CloseIcon size={16} />
              Pas disponible
            </p>
          )}
        </div>
        {short.length > 0 ? (
          <ul className="moment-specs" style={{ "--count": short.length } as CSSProperties}>
            {short.map(({ key, label, value }) => (
              <li key={label}>
                <SpecGlyph icon={specIcon(key)} size={18} />
                <b style={{ "--chars": value.length } as CSSProperties}>{value}</b>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {usage ? (
          <div className="moment-usages">
            <p>Idéal pour</p>
            <UsageBadges compact value={usage} />
          </div>
        ) : null}
      </div>
      {children}
    </div>
  );
}
