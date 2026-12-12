import { GridIcon } from "@/components/ui/icons";
import CategoryArt from "@/features/categories/CategoryArt";
import type { Category } from "@/types/api";

// Le choix de la catégorie de la page Produits (12/12, demande de Mehdi) : la même image que sur le site, socle compris,
// au lieu de pilules. Les tuiles restent petites : le reste de la page doit se voir sans défiler.
// Sur téléphone (remarques de Mehdi) : « Toutes » et les quatre catégories tiennent sur une ligne, sans glisser ; le nom
// passe sur deux lignes au besoin (« Ordinateurs portables ») au lieu de déborder. Sur ordinateur, tuiles de largeur fixe.
// `value` : le slug choisi, vide pour « Toutes ». Un nouveau clic sur la catégorie choisie revient à « Toutes ».
export default function CategoryFilter({
  categories,
  value,
  onChange,
}: {
  categories: Category[];
  value: string;
  onChange: (slug: string) => void;
}) {
  const tile =
    "flex min-w-0 flex-col items-center gap-1 rounded-xl border bg-surface px-0.5 py-1.5 text-center text-[0.6rem] font-semibold leading-tight tracking-tight sm:tracking-normal transition-colors sm:w-[5.5rem] sm:shrink-0 sm:p-1.5 sm:text-xs";
  const state = (pressed: boolean) => (pressed ? "border-blue-ink bg-blue-soft text-blue-ink" : "border-line hover:border-blue-ink");

  return (
    <div role="group" aria-label="Catégorie" className="grid grid-cols-5 gap-1 sm:flex sm:flex-wrap sm:gap-2">
      <button type="button" aria-pressed={!value} className={`${tile} ${state(!value)}`} onClick={() => onChange("")}>
        <span className="flex h-11 items-center sm:h-14">
          <GridIcon size={26} />
        </span>
        <span className="w-full break-words">Toutes</span>
      </button>
      {categories.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={value === item.slug}
          className={`${tile} ${state(value === item.slug)}`}
          onClick={() => onChange(value === item.slug ? "" : item.slug)}
        >
          <span className="relative block h-11 w-full sm:h-14">
            <CategoryArt category={item} className="absolute inset-0" sizes="120px" />
          </span>
          <span className="line-clamp-2 w-full break-words">{item.name}</span>
        </button>
      ))}
    </div>
  );
}
