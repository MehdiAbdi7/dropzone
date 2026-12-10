"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import { DEVICE_KINDS, KIND_LABELS } from "@/config/catalog";
import { useCatalogQuery, useCreateCategoryMutation } from "@/features/admin/api/catalogApi";
import CatalogTile from "@/features/admin/catalog/CatalogTile";
import CatalogPrintButton from "@/features/admin/catalog/print/CatalogPrintButton";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import type { ProductKind } from "@/types/api";
import { CanEdit } from "@/features/admin/ReadOnly";

const KINDS = Object.keys(KIND_LABELS) as ProductKind[];
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

// Écran 1 du Catalogue : les catégories, avec ce qu'elles contiennent et leur stock.
// On y entre comme dans la Boutique : catégorie, marque, série, modèle.
export default function CatalogPage() {
  const { data: categories, isLoading, error } = useCatalogQuery();
  const [create, createState] = useCreateCategoryMutation();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ProductKind>("accessory");
  const [creating, setCreating] = useState(false);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    try {
      await create({ name, kind }).unwrap();
      setName("");
      setCreating(false);
    } catch {
      // Affiché sous le formulaire.
    }
  }

  return (
    <div className="max-w-5xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl sm:text-3xl">Produits</h1>
          <p className="text-ink-muted">Ajoute et personnalise les produits, par catégorie.</p>
        </div>
        <CatalogPrintButton />
      </div>
      <div className="flex flex-wrap gap-2">
        <CanEdit>
          <Link href="/admin/produits/nouveau" className="btn btn-primary btn-small">
            Nouveau produit
          </Link>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setCreating(true)}>
            Nouvelle catégorie
          </button>
        </CanEdit>
        <Link href="/admin/catalogue/modeles" className="btn btn-secondary btn-small">
          Tous les modèles
        </Link>
      </div>

      {error ? <p className="field-error">{errorMessage(error)}</p> : null}
      {isLoading ? <p className="text-ink-muted">Chargement…</p> : null}

      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {categories?.map((category) => (
          <li key={category.id}>
            <CatalogTile
              href={`/admin/catalogue/${category.id}`}
              title={category.name}
              subtitle={
                DEVICE_KINDS.includes(category.kind)
                  ? `${plural(category.brandCount, "marque")} · ${plural(category.seriesCount, "série")} · ${plural(category.modelCount, "modèle")}`
                  : `Sans séries · ${plural(category.productCount, "produit")}`
              }
              newStock={category.newStock}
              dealCount={category.dealCount}
            />
          </li>
        ))}
      </ul>
      {/* Créer une catégorie : une fenêtre, pas une tuile dans la grille (refonte du 18/11). */}
      <EditDialog open={creating} title="Nouvelle catégorie" size="sm" onClose={() => setCreating(false)} closeLabel="Annuler">
      <form onSubmit={onCreate} className="space-y-3">
        <Field id="category-name" label="+ Nouvelle catégorie">
          <input id="category-name" className="input" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field id="category-kind" label="Sorte">
          <select id="category-kind" className="input" value={kind} onChange={(event) => setKind(event.target.value as ProductKind)}>
            {KINDS.map((value) => (
              <option key={value} value={value}>
                {KIND_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>
        <button type="submit" className="btn btn-primary btn-small" disabled={createState.isLoading || name.trim().length < 2}>
          Créer
        </button>
        {createState.error ? <p className="field-error">{errorMessage(createState.error)}</p> : null}
      </form>
      </EditDialog>
    </div>
  );
}
