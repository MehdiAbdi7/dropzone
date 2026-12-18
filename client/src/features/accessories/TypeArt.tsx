import StandPhoto from "@/components/ui/StandPhoto";
import CategoryArt from "@/features/categories/CategoryArt";
import type { CategoryPhoto } from "@/types/api";

// L'image de la tuile d'un type d'accessoires, la même dans la Boutique et dans Personnalisation : la composition réglée
// par le gérant ; sans photo réglée, la photo d'un article du type posée sur le socle.
export default function TypeArt({ photos, image, sizes }: { photos: CategoryPhoto[]; image: string | null; sizes: string }) {
  if (photos.length === 0) {
    return <StandPhoto src={image} alt="" sizes={sizes} />;
  }
  return <CategoryArt category={{ kind: "accessory", photos, fallbackImage: null }} sizes={sizes} />;
}
