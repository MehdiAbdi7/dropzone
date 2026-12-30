import Image from "next/image";
import KeptImage from "./KeptImage";

// L'image d'un produit : une photo Cloudinary (optimisée par Next) ou une
// illustration SVG du catalogue de démo (servie telle quelle).
export default function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
  eager = false,
  urgent = false,
  offline = false,
  className = "p-4",
  size = 1,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  // Chargée tout de suite, sans être préchargée dans le <head> (≠ `priority`) : les copies d'un carrousel en boucle,
  // dont les images « à la demande » arrivaient trop tard et laissaient des cartes blanches (25/11).
  eager?: boolean;
  // L'image que l'on regarde en premier (le socle de l'accueil) : chargée tout de suite et avant les autres.
  urgent?: boolean;
  // Au comptoir (sélecteur de produits) : si la photo ne charge pas, sa copie gardée pour le hors ligne.
  offline?: boolean;
  // La marge autour de la photo. Une miniature la réduit : 16 px ne laissaient presque rien à voir (20/12).
  className?: string;
  // La part de la place que prend l'appareil, posé en bas au milieu (realSize.ts) : 1, toute la place.
  size?: number;
}) {
  if (!src) {
    return <div className="h-full w-full " aria-hidden="true" />;
  }
  const Photo = offline ? KeptImage : Image;
  return (
    <Photo
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      loading={eager || urgent ? "eager" : undefined}
      // Les images « eager » sont celles de carrousels plus bas dans la page : elles partent tout de suite, mais passent
      // après. Sans cela (02/12), elles prenaient la place de l'image principale, qui arrivait en dernier.
      fetchPriority={urgent ? "high" : eager ? "low" : undefined}
      unoptimized={src.endsWith(".svg")}
      className={`object-contain ${className}`}
      style={size === 1 ? undefined : { inset: `auto auto 0 ${50 * (1 - size)}%`, width: `${100 * size}%`, maxWidth: "none", height: `${100 * size}%`, objectPosition: "bottom" }}
    />
  );
}
