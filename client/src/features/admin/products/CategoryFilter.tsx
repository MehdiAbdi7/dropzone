import { GridIcon } from "@/components/ui/icons";
import CategoryArt from "@/features/categories/CategoryArt";
import type { Category } from "@/types/api";

// Le choix de la catégorie de la page Produits (12/12, demande de Mehdi) : la même image que sur le site, socle compris,
// au lieu de pilules. Les tuiles restent petites : le reste de la page doit se voir sans défiler.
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
    "flex min-w-0 flex-col items-center gap-1 rounded-xl border bg-surface p-1.5 text-center text-[0.7rem] font-semibold leading-tight transition-colors sm:text-xs";
  const state = (pressed: boolean) => (pressed ? "border-blue-ink bg-blue-soft text-blue-ink" : "border-line hover:border-blue-ink");

  return (
    <div role="group" aria-label="Catégorie" className="grid grid-cols-5 gap-2 sm:max-w-2xl">
      <button type="button" aria-pressed={!value} className={`${tile} ${state(!value)}`} onClick={() => onChange("")}>
        <span className="flex h-12 items-center sm:h-14">
          <GridIcon size={26} />
        </span>
        Toutes
      </button>
      {categories.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={value === item.slug}
          className={`${tile} ${state(value === item.slug)}`}
          onClick={() => onChange(value === item.slug ? "" : item.slug)}
        >
          <span className="relative block h-12 w-full sm:h-14">
            <CategoryArt category={item} className="absolute inset-0" sizes="120px" />
          </span>
          {item.name}
        </button>
      ))}
    </div>
  );
}
