"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type KeyboardEvent } from "react";
import BrandName from "@/components/ui/BrandName";
import { SearchIcon } from "@/components/ui/icons";
import type { JourneyCondition } from "./journey";
import { useLazyJourneyBrandsQuery, useLazyJourneyCategoriesQuery } from "./journeyApi";
import { STATE_STEPS } from "./links";
import { type SeriesEntry, matchSeries, seriesEntries } from "./seriesSearch";

type Load = "idle" | "loading" | "ready" | "error";

// Le champ de recherche de séries (01/12, demande du patron), le même partout : l'en-tête (fenêtre de la loupe), l'accueil
// et les pages de la Boutique. On tape « iphone », une liste descend sous le champ avec seulement les SÉRIES (iPhone 18,
// iPhone 17…), et un clic mène à la page des modèles de la série. Il remplace l'ancienne page de recherche /produits.
// Les séries sont lues une seule fois, au premier clic dans le champ (catégories, puis marques et séries de chaque catégorie
// d'appareils ; les accessoires n'ont pas de séries).
export default function SeriesSearchBox({
  category,
  condition,
  autoFocus = false,
  onDone,
  className = "",
  placeholder = "Chercher un modèle…",
}: {
  // Une page de catégorie ne cherche que dans ses séries.
  category?: string;
  // L'état que gardent les liens (« Nos occasions »).
  condition?: JourneyCondition;
  autoFocus?: boolean;
  // Appelé après le choix d'une série ou Échap (l'en-tête referme sa fenêtre).
  onDone?: () => void;
  className?: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const id = useId();
  const [loadCategories] = useLazyJourneyCategoriesQuery();
  const [loadBrands] = useLazyJourneyBrandsQuery();
  const [entries, setEntries] = useState<SeriesEntry[]>([]);
  const [load, setLoad] = useState<Load>("idle");
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  async function loadSeries() {
    if (load === "loading" || load === "ready") return;
    setLoad("loading");
    try {
      const categories = await loadCategories(undefined, true).unwrap();
      const devices = categories.filter((item) => item.kind !== "accessory");
      const lists = await Promise.all(
        devices.map(async (item) => seriesEntries(item, await loadBrands(item.slug, true).unwrap())),
      );
      setEntries(lists.flat());
      setLoad("ready");
    } catch {
      setLoad("error");
    }
  }

  const results = matchSeries(entries, value, 6, category).map((entry) => (condition ? { ...entry, href: `${entry.href}&etat=${STATE_STEPS[condition]}` } : entry));
  const showPanel = open && value.trim().length > 0;
  const current = Math.min(active, Math.max(results.length - 1, 0));

  function done() {
    setOpen(false);
    setValue("");
    setActive(0);
    onDone?.();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length > 0) {
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((index) => (index + step + results.length) % results.length);
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      const chosen = results[current];
      if (chosen) {
        router.push(chosen.href);
        done();
      }
    } else if (event.key === "Escape") {
      done();
    }
  }

  return (
    <div className={`relative ${className}`}>
      <SearchIcon size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted" />
      <label htmlFor={id} className="sr-only">
        Chercher une série (iPhone, Galaxy…)
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        autoComplete="off"
        // La fenêtre de la loupe s'ouvre pour taper tout de suite.
        autoFocus={autoFocus}
        type="search"
        className="input w-full ps-10"
        placeholder={placeholder}
        value={value}
        onFocus={() => {
          setOpen(true);
          void loadSeries();
        }}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setValue(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      {showPanel ? (
        <div
          // mousedown avant le blur du champ : sans ça, la liste disparaît avant le clic sur une série.
          onMouseDown={(event) => event.preventDefault()}
          className="search-drop absolute text-start inset-x-0 top-full z-40 mt-2 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow)]"
        >
          {load === "loading" || load === "idle" ? (
            <p className="px-3 py-2 text-sm text-ink-muted">Chargement des séries…</p>
          ) : load === "error" ? (
            <p role="alert" className="px-3 py-2 text-sm text-red">
              La recherche ne répond pas pour le moment.
            </p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2 text-sm text-ink-muted">Aucune série ne correspond à « {value.trim()} ».</p>
          ) : (
            <ul id={`${id}-list`} role="listbox" aria-label="Séries" className="grid gap-0.5">
              {results.map((entry, index) => (
                <li key={entry.href} role="option" aria-selected={index === current}>
                  <Link
                    href={entry.href}
                    onClick={done}
                    onMouseEnter={() => setActive(index)}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 ${index === current ? "bg-surface-2" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{entry.name}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        <BrandName name={entry.brand} /> · {entry.category}
                      </span>
                    </span>
                    <span aria-hidden="true" className="text-blue-ink">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
