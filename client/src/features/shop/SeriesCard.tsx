import type { Palette } from "@/config/colors";
import type { SeriesSummary } from "@/types/api";
import SeriesCover from "./SeriesCover";

// L'affiche d'une série au comptoir (fenêtre de vente) : un bouton, la page ne change pas. La Boutique a sa vitrine
// (SeriesStage). Une série épuisée reste visible, grisée et sans bouton (on la voit, on ne la clique pas).
export default function SeriesCard({
  series,
  onSelect,
  palette,
  priority,
}: {
  series: SeriesSummary;
  onSelect: () => void;
  palette: Palette;
  priority: boolean;
}) {
  const modelCount = series.models.length;
  const body = (
    <>
      <div className="series-media">
        <SeriesCover series={series} palette={palette} sizes="(min-width: 1024px) 300px, (min-width: 768px) 33vw, 50vw" priority={priority} offline />
      </div>
      {/* Même bandeau que SeriesTile du Catalogue (tailles comprises) : le nom, puis une pastille avec le nombre de modèles. */}
      <div className="absolute inset-x-0 bottom-0 z-10 space-y-1.5 p-2 sm:space-y-2 sm:p-3">
        <h2 className="series-title w-fit max-w-full min-w-0 truncate text-base leading-tight font-extrabold sm:text-xl">{series.name}</h2>
        <div className="flex min-w-0 flex-wrap gap-1 text-[10px] font-bold sm:gap-1.5 sm:text-xs">
          <span className="rounded-full border border-white/25 bg-black/75 px-1.5 py-0.5 text-white sm:px-2">
            {modelCount} modèle{modelCount > 1 ? "s" : ""}
          </span>
          {series.soldOut ? <span className="rounded-full bg-[#d61f45] px-1.5 py-0.5 text-white sm:px-2">Épuisé</span> : null}
        </div>
      </div>
    </>
  );

  if (series.soldOut) {
    return (
      <div aria-disabled="true" className="series-card">
        {body}
      </div>
    );
  }
  return (
    <button type="button" onClick={onSelect} className="series-card w-full text-left">
      {body}
    </button>
  );
}
