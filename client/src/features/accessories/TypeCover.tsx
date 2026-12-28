import Image from "next/image";
import KeptImage from "@/components/ui/KeptImage";
import type { typeTiles } from "./filters";
import TypeArt from "./TypeArt";

// L'image d'un type d'accessoires, qui remplit son parent : l'affiche envoyée depuis la Vitrine (23/12, demande de Mehdi :
// comme les séries) ou, sans elle, ses articles posés sur le socle, en grand et au milieu.
export default function TypeCover({ tile, sizes, priority = false, offline = false }: { tile: ReturnType<typeof typeTiles>[number]; sizes: string; priority?: boolean; offline?: boolean }) {
  // Au comptoir, la couverture a une copie pour le hors ligne.
  const Cover = offline ? KeptImage : Image;
  // `crossOrigin` : la photo vient de Cloudinary, et l'eau (ripple.ts) ne peut la dessiner qu'avec son accord (28/12).
  if (tile.coverUrl) return <Cover crossOrigin="anonymous" src={tile.coverUrl} alt="" fill sizes={sizes} priority={priority} className="object-cover" />;
  return (
    <div className="brand-dark absolute inset-0 bg-[radial-gradient(55%_70%_at_20%_30%,rgb(51_88_255/0.45),transparent_75%),radial-gradient(55%_70%_at_80%_60%,rgb(255_46_77/0.32),transparent_75%)]">
      <div className="absolute inset-x-0 top-[4%] bottom-[16%]">
        <TypeArt photos={tile.photos} image={tile.image} sizes={sizes} />
      </div>
    </div>
  );
}
