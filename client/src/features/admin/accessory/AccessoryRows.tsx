"use client";

import Link from "next/link";
import { useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import type { AdminProductRow } from "@/features/admin/api/productsApi";
import { CanEdit } from "@/features/admin/ReadOnly";
import { kindIcon } from "@/features/shop/colors";
import { filterAccessories, rowSummary } from "./listRules";

// La liste d'un type d'accessoires (05/12) : une ligne par produit au lieu d'une grande carte, une recherche et les
// marques en filtres. Toute la ligne ouvre la fiche ; « Supprimer » reste dans la fiche.
export default function AccessoryRows({
  products,
  makers,
  newHref,
}: {
  products: AdminProductRow[];
  // Toutes les marques du type, même sans produit : on peut y ajouter le premier.
  makers: { id: number; name: string }[];
  newHref: (makerId: number) => string;
}) {
  const [search, setSearch] = useState("");
  const [makerId, setMakerId] = useState<number | "all">("all");
  // Les marques par ordre alphabétique : la liste arrive du plus récent au plus ancien.
  const sorted = [...makers].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  // La marque choisie n'existe plus : on revient à tous.
  const chosen = sorted.find((maker) => maker.id === makerId);
  const active = chosen ? chosen.id : "all";
  const shown = filterAccessories(products, search, active);

  return (
    <div className="space-y-3">
      <input
        type="search"
        aria-label="Chercher un accessoire"
        className="input sm:max-w-sm"
        placeholder="Chercher un accessoire"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {sorted.length > 0 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Marques">
          <button type="button" className="chip" aria-pressed={active === "all"} onClick={() => setMakerId("all")}>
            Tout {products.length}
          </button>
          {sorted.map(({ id, name }) => (
            <button key={id} type="button" className="chip" aria-pressed={active === id} onClick={() => setMakerId(id)}>
              {name} {products.filter((p) => p.maker?.id === id).length}
            </button>
          ))}
        </div>
      ) : null}
      {chosen ? (
        <CanEdit>
          <Link href={newHref(chosen.id)} className="btn btn-secondary btn-small">
            + Nouvel accessoire {chosen.name}
          </Link>
        </CanEdit>
      ) : null}
      {shown.length === 0 ? <p className="text-sm text-ink-muted">Aucun accessoire trouvé.</p> : null}
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((product) => (
          <li key={product.id}>
            <Link href={`/admin/produits/${product.id}`} className="card flex h-full items-center gap-3 p-2.5 hover:border-blue-ink">
              <span className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                <ProductImage src={product.image ?? kindIcon("accessory")} alt="" sizes="56px" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm leading-tight font-bold">{product.name}</span>
                <span className="mt-0.5 block text-xs text-ink-muted">{rowSummary(product)}</span>
                <span className={`block text-xs ${product.newStock > 0 ? "text-ink-muted" : "font-semibold text-red"}`}>
                  {product.newStock > 0 ? `${product.newStock} en stock` : "Rupture de stock"}
                </span>
              </span>
              {product.status === "draft" ? <span className="badge shrink-0 bg-amber-soft text-ink">Brouillon</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
