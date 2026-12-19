import Link from "next/link";
import type { typeTiles } from "./filters";
import TypeArt from "./TypeArt";

// L'affiche d'un type d'accessoires (19/12, demande de Mehdi : le même affichage que les séries des autres catégories) :
// la même carte que SeriesCard, l'image en fond et le nom en bandeau. Toute l'affiche est un lien vers la liste du type.
export default function TypeTile({ tile, href }: { tile: ReturnType<typeof typeTiles>[number]; href: string }) {
  return (
    <Link href={href} className="brand-dark series-card">
      <div className="series-media bg-[radial-gradient(70%_90%_at_75%_40%,rgb(61_75_255/0.35),transparent_70%)]">
        <div className="absolute top-0 right-0 h-[62%] w-[62%]">
          <TypeArt photos={tile.photos} image={tile.image} sizes="(min-width: 1280px) 240px, 33vw" />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 space-y-1.5 p-2 sm:space-y-2 sm:p-3">
        <h2 className="series-title w-fit max-w-full truncate text-base leading-tight font-extrabold sm:text-xl">{tile.name}</h2>
        <span className="inline-block rounded-full border border-white/25 bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white sm:px-2 sm:text-xs">
          {tile.count} article{tile.count > 1 ? "s" : ""}
        </span>
      </div>
    </Link>
  );
}
