"use client";

import { useState } from "react";
import { useCatalogSheetQuery, type SheetProduct } from "@/features/admin/api/catalogSheetApi";
import { useCosts } from "@/features/admin/costs/CostGuard";
import EditDialog from "@/features/admin/products/EditDialog";
import { useMeQuery } from "@/features/auth/authApi";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import type { ExcelInput } from "./stockExcel";
import {
  brandKey,
  categoryOf,
  choicesOf,
  exportLines,
  exportTitle,
  modelKey,
  seriesKey,
  SORTS,
  startFilters,
  totalsOf,
  type Choice,
  type ExportScope,
  type Filters,
  type SortBy,
} from "./stockExport";

// La clé du prix d'achat de l'export : un seul code le débloque pour le fichier.
export const STOCK_COST_KEY = "stock:export";

// Les titres de la fenêtre : gros et tous pareils, avec un trait bleu pour les repérer d'un coup d'œil.
const TITLE = "border-l-4 border-blue pl-2 font-display text-lg font-extrabold";

type Props = {
  scope: ExportScope;
  day: string;
  onClose: () => void;
  onExcel: (input: ExcelInput) => void;
  onPdf: (input: ExcelInput) => void;
  onPrint: (input: ExcelInput) => void;
  error: string | null;
};

// La fenêtre « Exporter le stock » (refaite le 17/12) : on coche ce qu'on veut, de la catégorie jusqu'au modèle, l'état, le
// stock et le statut, on choisit l'ordre des lignes, puis Excel, PDF ou Imprimer. Le rangement du fichier est automatique.
// En bas, toujours visible : le titre du futur fichier et ce qu'il contiendra.
export default function StockExportDialog({ scope, day, onClose, onExcel, onPdf, onPrint, error }: Props) {
  const { data, error: loadError } = useCatalogSheetQuery();
  return (
    <EditDialog open title="Exporter le stock" size="md" onClose={onClose} closeLabel="Annuler">
      {loadError ? (
        <p role="alert" className="field-error">
          {errorMessage(loadError)}
        </p>
      ) : !data ? (
        <p role="status" className="text-ink-muted">
          Chargement du stock…
        </p>
      ) : (
        <Form products={data} scope={scope} day={day} onExcel={onExcel} onPdf={onPdf} onPrint={onPrint} error={error} />
      )}
    </EditDialog>
  );
}

function Form({ products, scope, day, onExcel, onPdf, onPrint, error }: Omit<Props, "onClose"> & { products: SheetProduct[] }) {
  const [filters, setFilters] = useState<Filters>(() => startFilters(products, scope));
  const [sortBy, setSortBy] = useState<SortBy>("name");
  const [purchase, setPurchase] = useState(false);
  const { isVisible, reveal } = useCosts();
  const { data: me } = useMeQuery();
  // Le fichier Excel : le patron et le responsable magasin.
  const canExcel = me?.role === "admin" || me?.role === "store_manager";

  const choices = choicesOf(products, filters);
  const hidden = new Set(filters.hidden);
  const lines = exportLines(products, filters);
  const totals = totalsOf(lines);
  // Seuls ceux qui ont le droit reçoivent des prix d'achat : sans aucun, l'option n'a pas de sens.
  const hasCosts = products.some((product) => product.variants.some((variant) => variant.purchasePrice != null));
  const withPurchase = purchase && hasCosts && isVisible(STOCK_COST_KEY);
  const input: ExcelInput = { products, filters, sortBy, withPurchase, day };

  // Le nombre d'appareils derrière chaque case, avec les autres choix (état, stock, statut) mais sans les décochages.
  const counted = exportLines(products, { ...filters, hidden: [] });
  const unitsFor = (key: (product: SheetProduct) => string, value: string) =>
    counted.filter((line) => key(line.product) === value).reduce((sum, line) => sum + line.variant.stock, 0);

  const toggleHidden = (key: string) => setFilters({ ...filters, hidden: hidden.has(key) ? filters.hidden.filter((item) => item !== key) : [...filters.hidden, key] });
  const setLevel = (items: Choice[], show: boolean) => {
    const keys = new Set(items.map((item) => item.key));
    setFilters({ ...filters, hidden: show ? filters.hidden.filter((key) => !keys.has(key)) : [...new Set([...filters.hidden, ...keys])] });
  };
  function toggleIn<K extends "categories" | "conditions" | "stock" | "statuses">(field: K, value: Filters[K][number]) {
    const current = filters[field] as string[];
    setFilters({ ...filters, [field]: current.includes(value) ? current.filter((item) => item !== value) : [...current, value] });
  }

  const level = (title: string, items: Choice[], key: (product: SheetProduct) => string) =>
    items.length === 0 ? null : (
      <Section title={title} onAll={() => setLevel(items, true)} onNone={() => setLevel(items, false)}>
        <Grouped items={items}>
          {(item) => <Check key={item.key} checked={!hidden.has(item.key)} label={item.label} note={unitsFor(key, item.key)} onChange={() => toggleHidden(item.key)} />}
        </Grouped>
      </Section>
    );

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-muted">Coche ce que tu veux dans le fichier. Le rangement (par catégorie, marque, série ou modèle) se fait tout seul.</p>

      <Section
        title="Catégories"
        onAll={() => setFilters({ ...filters, categories: choices.categories })}
        onNone={() => setFilters({ ...filters, categories: [] })}
      >
        <List>
          {choices.categories.map((category) => (
            <Check key={category} checked={filters.categories.includes(category)} label={category} note={unitsFor(categoryOf, category)} onChange={() => toggleIn("categories", category)} />
          ))}
        </List>
      </Section>
      {level("Marques", choices.brands, brandKey)}
      {level("Séries", choices.series, seriesKey)}
      {level("Modèles", choices.models, modelKey)}

      <Section title="État">
        <Pair>
          <Check checked={filters.conditions.includes("new")} label="Neuf" onChange={() => toggleIn("conditions", "new")} />
          <Check checked={filters.conditions.includes("refurbished")} label="Occasion" onChange={() => toggleIn("conditions", "refurbished")} />
        </Pair>
      </Section>
      <Section title="Stock">
        <Pair>
          <Check checked={filters.stock.includes("in")} label="En stock" onChange={() => toggleIn("stock", "in")} />
          <Check checked={filters.stock.includes("out")} label="Épuisés" onChange={() => toggleIn("stock", "out")} />
        </Pair>
      </Section>
      <Section title="Statut">
        <Pair>
          <Check checked={filters.statuses.includes("published")} label="En ligne" onChange={() => toggleIn("statuses", "published")} />
          <Check checked={filters.statuses.includes("draft")} label="Brouillons" onChange={() => toggleIn("statuses", "draft")} />
        </Pair>
      </Section>

      <Section title="Ordre des lignes">
        <select aria-label="Ordre des lignes" className="input w-full" value={sortBy} onChange={(event) => setSortBy(event.target.value as SortBy)}>
          {SORTS.map((sort) => (
            <option key={sort.key} value={sort.key}>
              {sort.label}
            </option>
          ))}
        </select>
      </Section>

      {hasCosts ? (
        <Section title="Prix d'achat">
          <Check checked={purchase} label="Ajouter le prix d'achat et la marge" onChange={() => setPurchase(!purchase)} />
          {purchase && !isVisible(STOCK_COST_KEY) ? (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
              Masqué : il ne sera pas écrit sans le code.
              <button type="button" className="btn btn-secondary btn-small" onClick={() => reveal(STOCK_COST_KEY)}>
                Saisir le code
              </button>
            </p>
          ) : null}
        </Section>
      ) : null}

      {/* Collé en bas : le titre du fichier, ce qu'il contiendra, et les boutons, même quand les listes sont longues. */}
      <div className="sticky -bottom-4 -mx-4 -mb-4 space-y-2 border-t border-line bg-surface p-4 sm:-bottom-5 sm:-mx-5 sm:-mb-5">
        <p className="font-bold">{exportTitle(lines, filters, day)}</p>
        <p role="status" className="text-sm text-ink-muted">
          {lines.length === 0
            ? "Rien ne correspond : coche au moins une case dans chaque partie."
            : `${totals.units} appareil${totals.units > 1 ? "s" : ""} · ${totals.variants} variante${totals.variants > 1 ? "s" : ""} · ${formatPrice(totals.sale)}`}
        </p>
        {error ? (
          <p role="alert" className="field-error">
            {error}
          </p>
        ) : null}
        <div className={`grid gap-2 ${canExcel ? "grid-cols-3" : "grid-cols-2"}`}>
          {canExcel ? (
            <button type="button" className="btn btn-primary px-2" disabled={lines.length === 0} onClick={() => onExcel(input)}>
              Excel
            </button>
          ) : null}
          <button type="button" className={`btn px-2 ${canExcel ? "btn-secondary" : "btn-primary"}`} disabled={lines.length === 0} onClick={() => onPdf(input)}>
            PDF
          </button>
          <button type="button" className="btn btn-secondary px-2" disabled={lines.length === 0} onClick={() => onPrint(input)}>
            Imprimer
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, onAll, onNone, children }: { title: string; onAll?: () => void; onNone?: () => void; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className={TITLE}>{title}</h3>
        {onAll && onNone ? (
          <div className="flex shrink-0 gap-2">
            <button type="button" className="btn btn-secondary btn-small" onClick={onAll}>
              Tout
            </button>
            <button type="button" className="btn btn-secondary btn-small" onClick={onNone}>
              Rien
            </button>
          </div>
        ) : null}
      </div>
      {children}
    </section>
  );
}

// Une case par ligne (deux colonnes sur un écran large) : un nom long passe à la ligne DANS sa case, jamais à côté. Sur
// ordinateur, une longue liste défile dans son cadre ; sur téléphone, elle s'étend (deux défilements l'un dans l'autre gênent le doigt).
function List({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-1.5 sm:max-h-64 sm:grid-cols-2 sm:overflow-y-auto">{children}</div>;
}
// Deux cases côte à côte, l'une sous l'autre sur un très petit écran (« Occasion » ne se coupe jamais).
const Pair = ({ children }: { children: React.ReactNode }) => <div className="grid gap-1.5 min-[360px]:grid-cols-2">{children}</div>;

// Les cases d'un niveau rangées sous leur parent (« Smartphones », « Apple · iPhone 15 ») quand il y en a plusieurs.
function Grouped({ items, children }: { items: Choice[]; children: (item: Choice) => React.ReactNode }) {
  const parents = [...new Set(items.map((item) => item.parent))];
  if (parents.length === 1) return <List>{items.map(children)}</List>;
  return (
    <div className="space-y-3 sm:max-h-80 sm:overflow-y-auto">
      {parents.map((parent) => (
        <div key={parent} className="space-y-1.5">
          <p className="text-sm font-semibold text-ink-muted">{parent}</p>
          <div className="grid gap-1.5 sm:grid-cols-2">{items.filter((item) => item.parent === parent).map(children)}</div>
        </div>
      ))}
    </div>
  );
}

function Check({ checked, label, note, onChange }: { checked: boolean; label: string; note?: number; onChange: () => void }) {
  return (
    <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 ${checked ? "border-blue bg-blue/10" : "border-line bg-surface"}`}>
      <input type="checkbox" className="size-5 shrink-0 accent-[var(--blue)]" checked={checked} onChange={onChange} />
      <span className="min-w-0 flex-1 font-semibold break-words">{label}</span>
      {note !== undefined ? <span className="shrink-0 text-sm text-ink-muted tabular-nums">{note}</span> : null}
    </label>
  );
}
