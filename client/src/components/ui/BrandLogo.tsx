import Image from "next/image";
import type { CSSProperties } from "react";
import { brandLook } from "@/config/brandLogos";

// Le vrai logo d'une marque, à ses proportions et dans ses couleurs (brandLogos.ts, brand-look.css). À côté d'un nom écrit : BrandName.
// Une marque que la bibliothèque ne connaît pas montre l'image envoyée par le gérant (`url`), sur un petit fond blanc.
export default function BrandLogo({
  name,
  url = null,
  size,
}: {
  name: string;
  url?: string | null;
  // La hauteur d'un symbole, en pixels. Sans elle, celle de l'endroit (`--mark`).
  size?: number;
}) {
  const mark = size ? { "--mark": `${size}px` } : undefined;
  const look = brandLook(name, url);
  if (look) {
    const colors = { "--brand": look.color, "--paint": look.paint, "--holes": look.holes };
    return <span aria-hidden="true" className="brand-mark" data-deep={look.deep} data-holes={look.holes ? "" : undefined} style={{ ...mark, ...colors, "--drawing": `url(${look.file})`, "--wide": look.wide, "--tall": look.tall } as CSSProperties} />;
  }
  return url && !url.startsWith("/brands/") ? <Image src={url} alt="" width={96} height={96} className="brand-photo" style={mark as CSSProperties} /> : null;
}
