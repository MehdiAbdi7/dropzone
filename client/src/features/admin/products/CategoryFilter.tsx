import { GridIcon } from "@/components/ui/icons";
import CategoryArt from "@/features/categories/CategoryArt";
import type { Category } from "@/types/api";

// Le choix de la catégorie de la page Produits (12/12, demande de Mehdi) : la même image que sur le site, socle compris,
// au lieu de pilules. Les tuiles restent petites : le reste de la page doit se voir sans défiler.
// « Toutes » reste à part, toujours visible ; les catégories sont dans leur propre conteneur (idée de Mehdi). Elles s'y
// partagent la largeur tant qu'elles tiennent (`flex-1`, au moins `min-w-[4.125rem]`, la largeur de « Smartphones ») ; s'il y en a plus, le conteneur glisse au
// doigt et le reste de la page ne bouge pas. Le nom passe sur deux lignes au besoin (« Ordinateurs portables »).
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
    "flex flex-col items-center gap-1 rounded-xl border bg-surface px-0.5 py-1.5 text-center text-[0.6rem] font-semibold leading-tight tracking-tight transition-colors sm:w-[5.5rem] sm:flex-none sm:p-1.5 sm:text-xs sm:tracking-normal";
  const state = (pressed: boolean) => (pressed ? "border-blue-ink bg-blue-soft text-blue-ink" : "border-line hover:border-blue-ink");

  return (
    <div role="group" aria-label="Catégorie" className="flex items-stretch gap-1 sm:gap-2">
      <button type="button" aria-pressed={!value} className={`${tile} w-12 shrink-0 ${state(!value)}`} onClick={() => onChange("")}>
        <span className="flex h-11 items-center sm:h-14">
          <GridIcon size={22} />
        </span>
        <span className="w-full">Toutes</span>
      </button>
      <div className="scroll-hint scrollbar-hide flex min-w-0 flex-1 gap-1 overflow-x-auto rounded-2xl border border-line p-1 sm:flex-none sm:gap-2 sm:p-1.5">
        {categories.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={value === item.slug}
            className={`${tile} min-w-[4.125rem] flex-1 basis-0 ${state(value === item.slug)}`}
            onClick={() => onChange(value === item.slug ? "" : item.slug)}
          >
            <span className="relative block h-11 w-full sm:h-14">
              <CategoryArt category={item} className="absolute inset-0" sizes="120px" />
            </span>
            <span className="line-clamp-2 w-full">{item.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
