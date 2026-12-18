import StandPhoto from "@/components/ui/StandPhoto";
import { formatPrice } from "@/lib/format";
import type { AccessoryItem } from "@/types/api";
import { accessoryHint } from "./filters";

// La carte d'un accessoire (refonte du 12/11) : un bouton qui ouvre la fenêtre d'achat, pas un
// lien (on règle et on ajoute sans quitter la page). Depuis le 04/12 (demande de Mehdi), elle a l'habillage
// des cartes de « Notre sélection » (ProductCard avec `deco`) : décor néon, photo encadrée, marque, nom,
// ce qu'on choisira (« De 20 à 100 W ») et le prix sous un trait, « À partir de » quand il varie.
export default function AccessoryCard({ item, onOpen }: { item: AccessoryItem; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="card neon-deco backdrop-blur-none group flex w-full flex-col gap-2 p-2 text-start transition-[border-color,box-shadow] sm:gap-3 sm:p-3 sm:hover:border-blue-ink sm:hover:shadow-[var(--shadow)]"
    >
      <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-[10px] bg-surface-2/60">
        <StandPhoto src={item.image} alt="" sizes="(min-width: 1024px) 240px, 45vw" />
        {!item.inStock ? <span className="badge badge-out absolute top-2 left-2">Rupture</span> : null}
      </span>
      <span className="flex w-full flex-1 flex-col gap-1 pb-0.5 sm:px-1">
        {item.maker ? <span className="text-[0.7rem] font-semibold text-ink-muted sm:text-xs">{item.maker.name}</span> : null}
        <span className="line-clamp-3 font-display text-[0.8rem] leading-snug font-bold sm:line-clamp-2 sm:text-[0.95rem] sm:group-hover:text-blue-ink">
          {item.name}
        </span>
        {accessoryHint(item) ? (
          <span className="flex pt-0.5">
            <span className="max-w-full truncate rounded-md border border-line px-1.5 py-0.5 text-[0.65rem] font-semibold text-ink-muted sm:text-[0.7rem]">
              {accessoryHint(item)}
            </span>
          </span>
        ) : null}
        {/* Le prix, séparé par un trait et toujours en bas : les cartes d'une rangée s'alignent. */}
        <span className="mt-auto block pt-1.5 sm:pt-2">
          <span className="flex flex-wrap items-baseline justify-between gap-x-2 border-t border-line pt-1.5 leading-tight sm:pt-2">
            {item.inStock ? (
              <>
                <span className="text-[0.7rem] text-ink-muted sm:text-xs">{item.hasRange ? "À partir de" : "Prix"}</span>
                <span className="font-display text-sm font-bold whitespace-nowrap text-blue-ink tabular-nums sm:text-base">
                  {formatPrice(item.minPrice)}
                </span>
              </>
            ) : (
              <span className="text-sm text-ink-muted">Bientôt de retour</span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
