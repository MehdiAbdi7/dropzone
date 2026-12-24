"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRightIcon, CheckIcon, ChevronDownIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import CategoryArt from "@/features/categories/CategoryArt";
import type { CategoryOption } from "./categoryOptions";
import { forgetResults } from "./shopMemory";

// Le titre des résultats, en haut de leur grand bloc (24/12, demandes de Mehdi) : le retour, et le nom de la catégorie, qui ouvre les
// autres. Il remplace la barre du parcours.
export default function ResultsTitle({ current, categories, back }: { current: { name: string; slug: string }; categories: CategoryOption[]; back: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  // Comme la barre du parcours : revenu ici, la fiche ouverte avant n'a plus de résultats où retourner.
  useEffect(() => forgetResults(), []);

  return (
    <div className="results-title">
      {/* Une étape en arrière : la vitrine de la catégorie, dont la barre ramène ensuite aux catégories. */}
      <Link href={back} className="journey-back" aria-label="Retour">
        <ArrowRightIcon size={18} className="rotate-180" />
      </Link>
      <h2>
        <button type="button" className="results-category" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {current.name}
          <span className="journey-back">
            <ChevronDownIcon size={18} aria-hidden="true" />
            <span className="sr-only">Changer de catégorie</span>
          </span>
        </button>
      </h2>

      <Window open={open} label="Catégorie" size="sm" onClose={close}>
        <WindowHead title="Catégorie" onClose={close} />
        <WindowBody>
          <ul className="category-tiles">
            {categories.map(({ slug, name, href, count, art }) => {
              const here = slug === current.slug;
              return (
                <li key={slug}>
                  <Link
                    href={href}
                    aria-current={here ? "page" : undefined}
                    className="category-tile"
                    // Déjà dedans : la fenêtre se ferme, les filtres restent.
                    onClick={(event) => {
                      if (here) event.preventDefault();
                      close();
                    }}
                  >
                    <span className="category-tile-art">
                      <CategoryArt category={art} sizes="300px" />
                    </span>
                    <span className="category-tile-name">
                      {here ? <CheckIcon size={16} aria-hidden="true" /> : null}
                      {name}
                    </span>
                    <span className="category-tile-count">{count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </WindowBody>
      </Window>
    </div>
  );
}
