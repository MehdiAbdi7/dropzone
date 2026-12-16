"use client";

import { useState } from "react";
import { useCatalogSheetQuery, type SheetProduct } from "@/features/admin/api/catalogSheetApi";
import { GROUPS, SORTS, type StockOptions } from "@/features/admin/catalog/excel/stockExcel";
import { useCosts } from "@/features/admin/costs/CostGuard";
import type { Sheet } from "@/features/admin/history/historySheet";
import EditDialog from "@/features/admin/products/EditDialog";
import { useMeQuery } from "@/features/auth/authApi";
import { errorMessage } from "@/lib/errors";
import { buildTree, nodeState, preselect, productsOf, toggleNode, visibleProducts, type PrintScope, type TreeNode } from "./catalogPrint";
import { catalogSheet } from "./catalogSheet";

// La clé du prix d'achat de la feuille du catalogue : un seul code le débloque pour toute la feuille.
export const CATALOG_COST_KEY = "catalog:print";

// Une case qui peut être à moitié cochée (un niveau dont une partie seulement est choisie). `indeterminate` ne se règle pas
// par un attribut : seulement sur l'élément, d'où la fonction qui le reçoit.
function Check({ state, label, onChange }: { state: "all" | "some" | "none"; label: React.ReactNode; onChange: () => void }) {
  return (
    <label className="flex min-w-0 cursor-pointer items-center gap-2 py-1">
      <input
        type="checkbox"
        className="size-4 shrink-0 accent-[var(--blue)]"
        checked={state === "all"}
        ref={(element) => {
          if (element) element.indeterminate = state === "some";
        }}
        onChange={onChange}
      />
      <span className="min-w-0 truncate">{label}</span>
    </label>
  );
}

function NodeView({ node, selected, onToggle, depth }: { node: TreeNode; selected: ReadonlySet<number>; onToggle: (node: TreeNode) => void; depth: number }) {
  const state = nodeState(node, selected);
  if (node.children.length === 0) return <li className="pl-6"><Check state={state} label={node.label} onChange={() => onToggle(node)} /></li>;
  const count = node.productIds.filter((id) => selected.has(id)).length;
  return (
    <li>
      <details open={depth === 0}>
        <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <Check state={state} label={node.label} onChange={() => onToggle(node)} />
          <span className="ml-auto shrink-0 text-xs font-normal text-ink-muted">
            {count}/{node.productIds.length}
          </span>
        </summary>
        <ul className="ml-2 border-l border-line pl-3">
          {node.children.map((child) => (
            <NodeView key={child.key} node={child} selected={selected} onToggle={onToggle} depth={depth + 1} />
          ))}
        </ul>
      </details>
    </li>
  );
}

// La fenêtre « Imprimer le catalogue » (07/12) : le patron coche ce qu'il veut, tout, une catégorie, une marque, une série ou
// un seul modèle (cocher un niveau coche tout ce qu'il contient), choisit d'ajouter les brouillons et le prix d'achat, puis
// télécharge le PDF ou imprime. Elle n'existe que pendant qu'elle est ouverte : chaque ouverture repart de ce que la page du
// catalogue regardait (`scope`). Le prix d'achat suit le code des prix d'achat : sans lui, il n'est pas écrit.
export default function CatalogPrintDialog({
  scope,
  onClose,
  onPrint,
  onDownload,
  onExcel,
  error,
}: {
  scope: PrintScope;
  onClose: () => void;
  onPrint: (sheet: Sheet) => void;
  onDownload: (sheet: Sheet) => void;
  onExcel: (products: SheetProduct[], options: StockOptions) => void;
  error: string | null;
}) {
  const { data, error: loadError } = useCatalogSheetQuery();
  const { isVisible, reveal } = useCosts();
  const [drafts, setDrafts] = useState(false);
  const [format, setFormat] = useState<"pdf" | "excel">("pdf");
  const [purchase, setPurchase] = useState(false);
  // Le fichier Excel est au patron seul.
  const { data: me } = useMeQuery();
  const [excel, setExcel] = useState<Pick<StockOptions, "groupBy" | "sortBy" | "condition" | "withEmpty">>({
    groupBy: "category",
    sortBy: "name",
    condition: "all",
    withEmpty: false,
  });
  // null : la sélection de départ (ce que la page regardait) ; dès le premier clic, celle du patron.
  const [picked, setPicked] = useState<Set<number> | null>(null);

  const products = data ? visibleProducts(data, drafts) : [];
  const selected = picked ?? new Set(preselect(products, scope));
  // Seul l'admin reçoit des prix d'achat : sans aucun, l'option n'a pas de sens.
  const hasCosts = products.some((product) => product.variants.some((variant) => variant.purchasePrice != null));
  const showPurchase = purchase && hasCosts && isVisible(CATALOG_COST_KEY);
  const tree = buildTree(products);

  const chosen = productsOf(products, selected);
  const variantCount = chosen.reduce((sum, product) => sum + product.variants.length, 0);
  const sheet = () =>
    catalogSheet({
      products: chosen,
      subtitle: `${chosen.length} produit${chosen.length > 1 ? "s" : ""} · ${variantCount} variante${variantCount > 1 ? "s" : ""}${drafts ? " · brouillons compris" : ""}`,
      showPurchase,
    });
  const asExcel = me?.role === "admin" && format === "excel";
  const none = !data || chosen.length === 0;
  const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

  return (
    <EditDialog open title="Exporter" size="lg" onClose={onClose} closeLabel="Annuler">
      {loadError ? (
        <p role="alert" className="field-error">
          {errorMessage(loadError)}
        </p>
      ) : !data ? (
        <p role="status" className="text-ink-muted">
          Chargement du catalogue…
        </p>
      ) : (
        // Sur ordinateur, ce qu'on choisit à gauche et la forme du document à droite ; sur téléphone, l'un sous l'autre.
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <section aria-label="Produits à exporter" className="min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Les produits</h3>
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary btn-small" onClick={() => setPicked(new Set(products.map((product) => product.id)))}>
                  Tout
                </button>
                <button type="button" className="btn btn-secondary btn-small" onClick={() => setPicked(new Set())}>
                  Rien
                </button>
              </div>
            </div>
            <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-line bg-surface p-2 lg:max-h-96">
              {tree.map((node) => (
                <NodeView key={node.key} node={node} selected={selected} onToggle={(toggled) => setPicked(toggleNode(toggled, selected))} depth={0} />
              ))}
            </ul>
            <p className="text-sm text-ink-muted" role="status">
              {chosen.length === 0 ? "Coche au moins un produit." : `${plural(chosen.length, "produit")}, ${plural(variantCount, "variante")}`}
            </p>
          </section>

          <section aria-label="Forme du document" className="min-w-0 space-y-4">
            {me?.role === "admin" ? (
              <div role="group" aria-label="Format" className="segmented w-full">
                <button type="button" className="flex-1" aria-pressed={format === "pdf"} onClick={() => setFormat("pdf")}>
                  PDF / Imprimer
                </button>
                <button type="button" className="flex-1" aria-pressed={format === "excel"} onClick={() => setFormat("excel")}>
                  Excel
                </button>
              </div>
            ) : null}

            {asExcel ? (
              <>
                <Choice
                  label="Une feuille par"
                  value={excel.groupBy}
                  options={GROUPS.map((group) => ({ key: group.key, label: group.short }))}
                  onChange={(groupBy) => setExcel({ ...excel, groupBy })}
                />
                <Choice
                  label="État"
                  value={excel.condition}
                  options={[
                    { key: "all", label: "Tout" },
                    { key: "new", label: "Neuf" },
                    { key: "refurbished", label: "Occasion" },
                  ]}
                  onChange={(condition) => setExcel({ ...excel, condition })}
                />
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold">Trier par</p>
                  <select aria-label="Trier par" className="input w-full" value={excel.sortBy} onChange={(event) => setExcel({ ...excel, sortBy: event.target.value as StockOptions["sortBy"] })}>
                    {SORTS.map((sort) => (
                      <option key={sort.key} value={sort.key}>
                        {sort.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}

            <div className="space-y-2">
              <Option checked={drafts} onChange={() => setDrafts(!drafts)}>
                Inclure les brouillons
              </Option>
              {asExcel ? (
                <Option checked={excel.withEmpty} onChange={() => setExcel({ ...excel, withEmpty: !excel.withEmpty })}>
                  Inclure les produits épuisés
                </Option>
              ) : null}
              {hasCosts ? (
                <Option checked={purchase} onChange={() => setPurchase(!purchase)}>
                  {asExcel ? "Ajouter les prix d'achat" : "Ajouter le prix d'achat, la valeur d'achat et la marge"}
                </Option>
              ) : null}
              {hasCosts && purchase && !isVisible(CATALOG_COST_KEY) ? (
                <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                  Prix d&apos;achat masqué : il ne sera pas écrit.
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => reveal(CATALOG_COST_KEY)}>
                    Saisir le code
                  </button>
                </p>
              ) : null}
            </div>
          </section>
        </div>
      )}

      {/* Collé en bas de la fenêtre : l'action reste sous la main, même quand la liste est longue. */}
      <div className="sticky -bottom-4 -mx-4 -mb-4 space-y-2 border-t border-line bg-surface p-4 sm:-bottom-5 sm:-mx-5 sm:-mb-5">
        {error ? (
          <p role="alert" className="field-error">
            {error}
          </p>
        ) : null}
        {asExcel ? (
          <button type="button" className="btn btn-primary w-full" disabled={none} onClick={() => onExcel(chosen, { ...excel, withPurchase: showPurchase })}>
            Télécharger le fichier Excel
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-primary" disabled={none} onClick={() => onDownload(sheet())}>
              Télécharger PDF
            </button>
            <button type="button" className="btn btn-secondary" disabled={none} onClick={() => onPrint(sheet())}>
              Imprimer
            </button>
          </div>
        )}
      </div>
    </EditDialog>
  );
}

// Un choix entre quelques valeurs, en pilule (comme au Comptoir).
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { key: T; label: string }[]; onChange: (next: T) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold">{label}</p>
      <div role="group" aria-label={label} className="segmented w-full max-[359px]:[&>button]:px-1 max-[359px]:[&>button]:text-xs">
        {options.map((option) => (
          <button key={option.key} type="button" className="flex-1" aria-pressed={value === option.key} onClick={() => onChange(option.key)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// Une case à cocher sur toute la largeur. `shrink-0` : un texte sur deux lignes n'écrase plus la case.
function Option({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm">
      <input type="checkbox" className="size-4 shrink-0 accent-[var(--blue)]" checked={checked} onChange={onChange} />
      <span className="min-w-0">{children}</span>
    </label>
  );
}
