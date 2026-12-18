import type { Variant, VariantMedia } from "@/types/api";

// Ce que le client lit sur la fiche d'un appareil (« 2 photos et la vidéo »), pour savoir ce qu'il y aura à voir sous le
// téléphone. Null sans média, ou sans le champ (réponse d'une API plus ancienne).
export function mediaSummary(media: VariantMedia[] | undefined): string | null {
  if (!media || media.length === 0) {
    return null;
  }
  const photos = media.filter((item) => item.kind === "photo").length;
  const parts = [];
  if (photos > 0) parts.push(`${photos} photo${photos > 1 ? "s" : ""}`);
  // La vidéo d'un appareil est sa story Instagram (un lien) ; une ancienne vidéo est un fichier. Le client voit « la story ».
  const video = media.find((item) => item.kind === "video");
  if (video) parts.push(isInstagramLink(video.url) ? "la story" : "la vidéo");
  return parts.join(" et ");
}

// La vidéo d'une variante est le lien d'une story Instagram (27/11), ou, pour une ancienne vidéo, un fichier Cloudinary. Un
// lien Instagram ne s'affiche pas dans la page : la tuile « Story » l'ouvre sur Instagram (un nouvel onglet).
const INSTAGRAM_PREFIX = "https://www.instagram.com/";

export function isInstagramLink(url: string): boolean {
  return url.startsWith(INSTAGRAM_PREFIX);
}

// Ce que montre la fenêtre en grand (18/12, demande de Mehdi) : la photo principale d'abord, puis les photos (ou l'ancienne
// vidéo) de la variante. La story Instagram n'y est pas : c'est un lien.
// `main` marque la photo principale : elle est montrée sur le socle, les autres telles quelles.
export type GalleryItem = VariantMedia & { main?: true };

export function galleryOf(main: string | null, media: VariantMedia[]): GalleryItem[] {
  const own = media.filter((item) => !isInstagramLink(item.url));
  return main ? [{ kind: "photo", url: main, posterUrl: null, main: true }, ...own] : own;
}

// Où poser la loupe (18/12, « elle est trop loin de la photo ») : contre le bord droit de l'appareil, à la hauteur de son
// haut. La photo est détourée, centrée et posée en bas de sa case (`object-fit: contain`) : sa taille affichée se calcule
// donc avec ses dimensions. Trop large pour laisser la place, la loupe reste dans le cadre.
const LOUPE = 26;
const GAP = 4;
type Size = { width: number; height: number };

export function loupePlace(frame: Size, pad: { top: number; right: number; bottom: number; left: number }, photo: Size) {
  const width = frame.width - pad.left - pad.right;
  const height = frame.height - pad.top - pad.bottom;
  const scale = Math.min(width / photo.width, height / photo.height);
  const right = pad.left + (width + photo.width * scale) / 2;
  return {
    left: Math.round(Math.min(right + GAP, frame.width - LOUPE - GAP)),
    top: Math.round(pad.top + height - photo.height * scale),
  };
}

// Les photos et la vidéo montrées sous le téléphone (26/11) : celles de la variante choisie. Jamais celles de la couleur :
// plusieurs variantes peuvent partager une couleur, chacune a ses propres médias. Aucune variante choisie, une référence inconnu ou
// une réponse d'API sans le champ (mise en cache avant cette version) : rien à montrer.
export function shownMedia(variants: Variant[], reference: string | null): VariantMedia[] {
  if (!reference) {
    return [];
  }
  return variants.find((variant) => variant.reference === reference)?.media ?? [];
}
