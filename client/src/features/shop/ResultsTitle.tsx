"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, GridIcon, HeadphonesIcon, LaptopIcon, PhoneIcon, ScreenIcon, TabletIcon, WatchIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import { SHORT_CATEGORY } from "@/config/catalog";
import CategoryArt from "@/features/categories/CategoryArt";
import type { CategoryOption } from "./categoryOptions";
import HeaderBack from "./HeaderBack";
import type { JourneyCondition } from "./journey";
import { DEALS_HOME } from "./links";
import { BOUTIQUE_HOME, forgetResults } from "./shopMemory";
import type { ProductKind } from "@/types/api";

// « Ordinateurs portables » prenait deux lignes et repoussait sa flèche au bout (24/12, remarque de Mehdi) : le nom court de l'accueil.

const KIND_ICONS: Record<ProductKind, typeof GridIcon> = { phone: PhoneIcon, tablet: TabletIcon, laptop: LaptopIcon, watch: WatchIcon, accessory: HeadphonesIcon, audiovisual: ScreenIcon };

// Le titre du grand bloc d'une catégorie (24/12, demandes de Mehdi) : le retour au choix des catégories, et son nom, qui ouvre les
// autres. En occasion, les deux restent en occasion (26/12).
export default function ResultsTitle({ current, categories, condition }: { current: { name: string; slug: string; kind?: ProductKind }; categories: CategoryOption[]; condition?: JourneyCondition | null }) {
  const inDeals = condition === "refurbished";
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const Icon = current.kind ? KIND_ICONS[current.kind] : GridIcon;
  // Revenu ici, la fiche ouverte avant n'a plus de résultats où retourner.
  useEffect(() => forgetResults(), []);
  const titleRef = useRef<HTMLDivElement>(null);
  const back = inDeals ? DEALS_HOME : BOUTIQUE_HOME;

  return (
    <div ref={titleRef} className="results-title">
      <HeaderBack watch={titleRef} href={back} label="Retour aux catégories" />
      <Link href={back} className="journey-back" aria-label="Retour aux catégories">
        <ChevronRightIcon size={30} className="rotate-180" />
      </Link>
      <h2>
        <button type="button" className="results-category" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <Icon size={22} className="shrink-0 text-blue-ink" />
          {(current.kind && SHORT_CATEGORY[current.kind]) ?? current.name}
          <span className="results-chevron">
            <ChevronDownIcon size={16} aria-hidden="true" />
            <span className="sr-only">Changer de catégorie</span>
          </span>
        </button>
      </h2>

      <Window open={open} label="Catégorie" size="sm" onClose={close}>
        <WindowHead title="Catégorie" onClose={close} />
        <WindowBody>
          <ul className="category-tiles">
            {categories.map(({ slug, name, art, deals, ...every }) => {
              const here = slug === current.slug;
              const { href, count } = (inDeals && deals) || every;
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
