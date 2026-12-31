"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import KeptImage from "@/components/ui/KeptImage";
import { Stand } from "@/components/ui/StandPhoto";
import { boxStyle } from "@/features/home/DeviceStage";
import type { Category } from "@/types/api";
import { categoryDevices, contentBounds, standStyle, withStand } from "./art";

// L'image d'une catégorie, dessinée de la même façon partout (11/11) : sur sa tuile de
// l'accueil, dans la barre de la Boutique, dans Personnalisation. Ce sont toujours les mêmes
// photos, réglées une fois dans Personnalisation, aux mêmes places les unes par rapport aux
// autres ; seule l'échelle change.
//
// Le cadrage automatique : le cadre 5:4 de la composition est agrandi jusqu'à ce que la zone
// réellement occupée par les photos (contentBounds, art.ts) remplisse `fill` de la place, puis
// centré. Le calcul se fait en CSS : `container-type: size` donne au parent des unités `cqw` et
// `cqh` (1 % de sa largeur, de sa hauteur), donc rien à mesurer en JavaScript, et c'est juste à
// toutes les tailles. Seule la forme de chaque photo (largeur / hauteur) vient du navigateur, à
// son chargement : avant, chaque photo compte comme carrée.
// Le parent doit avoir une taille à lui. Décoratif (aria-hidden) : le nom est écrit à côté.
//
// Le socle (12/12, puis celui des produits le 18/12), à une place fixe du cadre (STAND, art.ts),
// la même que dans l'éditeur de Personnalisation, où le gérant pose ses photos dessus. Il entre dans la zone cadrée :
// rien n'est coupé. `stand={false}` l'enlève.
export default function CategoryArt({
  category,
  className = "absolute inset-0",
  fill = 0.9,
  sizes = "(min-width: 1024px) 600px, 90vw",
  stand = true,
  eager = false,
  offline = false,
}: {
  category: Pick<Category, "kind" | "photos" | "fallbackImage">;
  className?: string;
  // La part de la place que les photos remplissent (0,9 : une petite marge autour).
  fill?: number;
  sizes?: string;
  stand?: boolean;
  // Photos chargées tout de suite, comme `eager` de ProductImage : dans un carrousel, « à la demande », elles arrivaient une
  // fois la carte à l'écran, et le dessin se redimensionnait sous les yeux du client (22/12).
  eager?: boolean;
  // Au Comptoir : sans réseau, la copie de la photo gardée sur l'appareil, comme `offline` de ProductImage.
  offline?: boolean;
}) {
  const Photo = offline ? KeptImage : Image;
  const devices = categoryDevices(category);
  const [aspects, setAspects] = useState<Record<string, number>>({});
  const content = contentBounds(devices.map((device) => ({ box: device.box, aspect: aspects[device.src] ?? 1 })));
  const bounds = stand ? withStand(content) : content;
  const percent = fill * 100;
  // --f : la largeur du cadre. La plus grande qui fait tenir la zone occupée dans la place.
  const frame = {
    "--f": `calc(min(calc(${percent}cqw / ${bounds.width}), calc(${percent}cqh / ${bounds.height})) * var(--art-scale, 1))`,
    width: "var(--f)",
    aspectRatio: "5 / 4",
    left: `calc(50cqw - var(--f) * ${bounds.minX + bounds.width / 2})`,
    // Au milieu de la place, ou posé à `--art-base` de son bas (les tuiles de l'accueil : le socle juste au-dessus du nom).
    bottom: `calc(var(--art-base, calc(50cqh - var(--f) * ${bounds.height / 2})) - var(--f) * ${bounds.minY} - var(--f) * var(--art-shift, 0))`,
  } as CSSProperties;

  return (
    <div aria-hidden="true" className={`category-art [container-type:size] ${className}`}>
      <div className="absolute" style={frame}>
        {stand ? (
          <div className="category-stand" style={standStyle}>
            <Stand />
          </div>
        ) : null}
        {devices.map((device) => (
          <div key={device.slot} className="absolute aspect-square" style={boxStyle(device.box)}>
            <Photo
              src={device.src}
              alt=""
              fill
              sizes={sizes}
              loading={eager ? "eager" : undefined}
              fetchPriority={eager ? "low" : undefined}
              unoptimized={device.src.endsWith(".svg")}
              className="category-photo object-contain object-bottom"
              onLoad={(event) => {
                const { naturalWidth, naturalHeight } = event.currentTarget;
                if (naturalWidth > 0 && naturalHeight > 0) {
                  const aspect = naturalWidth / naturalHeight;
                  setAspects((current) => (current[device.src] === aspect ? current : { ...current, [device.src]: aspect }));
                }
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
