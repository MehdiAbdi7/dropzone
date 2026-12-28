import Image from "next/image";
import KeptImage from "@/components/ui/KeptImage";
import ProductImage from "@/components/ui/ProductImage";
import type { Palette } from "@/config/colors";
import type { SeriesSummary } from "@/types/api";
import { glowColor } from "./series";

// L'image d'une série, qui remplit son parent : la couverture envoyée par le gérant ou, sans elle, la photo du premier
// modèle sur une lueur de sa couleur. Pour la vitrine (SeriesStage), en boutique et au comptoir.
export default function SeriesCover({
  series,
  palette,
  sizes,
  priority = false,
  offline = false,
}: {
  series: SeriesSummary;
  palette: Palette;
  sizes: string;
  priority?: boolean;
  // Le comptoir : la couverture a une copie pour le hors ligne ; sur le site public, l'image ordinaire.
  offline?: boolean;
}) {
  const Cover = offline ? KeptImage : Image;
  // `crossOrigin` : la photo vient de Cloudinary, et l'eau (ripple.ts) ne peut la dessiner qu'avec son accord (28/12).
  if (series.coverUrl) return <Cover crossOrigin="anonymous" src={series.coverUrl} alt="" fill sizes={sizes} priority={priority} className="object-cover" />;
  return (
    <div
      className="absolute inset-0"
      style={{ background: `radial-gradient(70% 90% at 80% 40%, ${glowColor(series.fallback.color, palette)}, transparent 70%), #07080c` }}
    >
      {series.fallback.image ? (
        <div className="absolute right-[4%] top-[6%] h-[58%] w-[48%]">
          <ProductImage src={series.fallback.image} alt="" sizes={sizes} priority={priority} offline={offline} />
        </div>
      ) : null}
    </div>
  );
}
