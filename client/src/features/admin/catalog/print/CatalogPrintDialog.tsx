"use client";

import { useState } from "react";
import { useCatalogSheetQuery } from "@/features/admin/api/catalogSheetApi";
import { useCosts } from "@/features/admin/costs/CostGuard";
import type { Sheet } from "@/features/admin/history/historySheet";
import EditDialog from "@/features/admin/products/EditDialog";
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
  error,
}: {
  scope: PrintScope;
  onClose: () => void;
  onPrint: (sheet: Sheet) => void;
  onDownload: (sheet: Sheet) => void;
  error: string | null;
}) {
  const { data, error: loadError } = useCatalogSheetQuery();
  const { isVisible, reveal } = useCosts();
  const [drafts, setDrafts] = useState(false);
  const [purchase, setPurchase] = useState(false);
  // null : la sélection de départ (ce que la page regardait) ; dès le premier clic, celle du patron.
  const [picked, setPicked] = useState<Set<number> | null>(null);

  const products = data ? visibleProducts(data, drafts) : [];
  const selected = picked ?? new Set(preselect(products, scope));
  // Seul l'admin reçoit des prix d'achat : sans aucun, l'option n'a pas de sens.
  const hasCosts = products.some((product) => product.variants.some((variant) => variant.purchasePrice !== null));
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

  return (
    <EditDialog open title="Imprimer le catalogue" size="md" onClose={onClose} closeLabel="Annuler">
      <div className="space-y-4">
        {loadError ? (
          <p role="alert" className="field-error">
            {errorMessage(loadError)}
          </p>
        ) : !data ? (
          <p role="status" className="text-ink-muted">
            Chargement du catalogue…
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-ink-muted">
                {chosen.length} produit{chosen.length > 1 ? "s" : ""} choisi{chosen.length > 1 ? "s" : ""}, {variantCount} variante{variantCount > 1 ? "s" : ""}
              </p>
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary btn-small" onClick={() => setPicked(new Set(products.map((product) => product.id)))}>
                  Tout
                </button>
                <button type="button" className="btn btn-secondary btn-small" onClick={() => setPicked(new Set())}>
                  Rien
                </button>
              </div>
            </div>
            <ul className="max-h-[40vh] space-y-1 overflow-y-auto rounded-lg border border-line p-2">
              {tree.map((node) => (
                <NodeView key={node.key} node={node} selected={selected} onToggle={(toggled) => setPicked(toggleNode(toggled, selected))} depth={0} />
              ))}
            </ul>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold">Sur la feuille</legend>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-surface-2 px-3 py-2.5 text-sm">
                <input type="checkbox" className="size-4 accent-[var(--blue)]" checked={drafts} onChange={() => setDrafts(!drafts)} />
                Inclure les brouillons
              </label>
              {hasCosts ? (
                <>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-surface-2 px-3 py-2.5 text-sm">
                    <input type="checkbox" className="size-4 accent-[var(--blue)]" checked={purchase} onChange={() => setPurchase(!purchase)} />
                    Ajouter le prix d&apos;achat, la valeur d&apos;achat et la marge
                  </label>
                  {purchase && !isVisible(CATALOG_COST_KEY) ? (
                    <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                      Prix d&apos;achat masqué : il ne sera pas imprimé.
                      <button type="button" className="btn btn-secondary btn-small" onClick={() => reveal(CATALOG_COST_KEY)}>
                        Saisir le code
                      </button>
                    </p>
                  ) : null}
                </>
              ) : null}
            </fieldset>
          </>
        )}
        {error ? (
          <p role="alert" className="field-error">
            {error}
          </p>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-primary" disabled={!data || chosen.length === 0} onClick={() => onDownload(sheet())}>
            Télécharger en PDF
          </button>
          <button type="button" className="btn btn-secondary" disabled={!data || chosen.length === 0} onClick={() => onPrint(sheet())}>
            Imprimer
          </button>
        </div>
      </div>
    </EditDialog>
  );
}
