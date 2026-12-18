import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { typeTiles } from "./filters";
import TypeArt from "./TypeArt";

// La tuile d'un type d'accessoires (Chargeurs, Coques…) : un lien vers sa liste, à l'habillage des cartes d'accessoires.
export default function TypeTile({ tile, href }: { tile: ReturnType<typeof typeTiles>[number]; href: string }) {
  return (
    <Link
      href={href}
      className="card neon-deco backdrop-blur-none group flex w-full flex-col gap-2 p-2 text-center transition-[border-color,box-shadow] sm:gap-3 sm:p-3 sm:hover:border-blue-ink sm:hover:shadow-[var(--shadow)]"
    >
      <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-[10px] bg-surface-2/60">
        <TypeArt photos={tile.photos} image={tile.image} sizes="(min-width: 1024px) 240px, 45vw" />
      </span>
      <span className="flex flex-col gap-0.5 pb-1">
        <span className="font-display text-base leading-snug font-bold sm:text-lg sm:group-hover:text-blue-ink">{tile.name}</span>
        <span className="text-xs text-ink-muted sm:text-sm">
          {tile.count} article{tile.count > 1 ? "s" : ""}, dès {formatPrice(tile.minPrice)}
        </span>
      </span>
    </Link>
  );
}
