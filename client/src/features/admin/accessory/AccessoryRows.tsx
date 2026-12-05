"use client";

import Link from "next/link";
import { useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import type { AdminProductRow } from "@/features/admin/api/productsApi";
import { kindIcon } from "@/features/shop/colors";
import { filterAccessories, rowSummary } from "./listRules";

// La liste d'un type d'accessoires sur téléphone (05/12) : une ligne par produit au lieu d'une grande carte, une
// recherche et les marques en filtres. Toute la ligne ouvre la fiche ; « Supprimer » reste dans la fiche.
export default function AccessoryRows({ products }: { products: AdminProductRow[] }) {
  const [search, setSearch] = useState("");
  const [makerId, setMakerId] = useState<number | "all">("all");
  // Les marques par ordre alphabétique : la liste arrive du plus récent au plus ancien.
  const makers = [...new Map(products.flatMap((p) => (p.maker ? [[p.maker.id, p.maker.name] as const] : [])))].sort(
    ([, a], [, b]) => a.localeCompare(b, "fr"),
  );
  // La marque choisie n'a plus de produit : on revient à tous.
  const active = makers.some(([id]) => id === makerId) ? makerId : "all";
  const shown = filterAccessories(products, search, active);

  return (
    <div className="space-y-3 sm:hidden">
      <input
        type="search"
        aria-label="Chercher un accessoire"
        className="input"
        placeholder="Chercher un accessoire"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {makers.length > 0 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Marques">
          <button type="button" className="chip" aria-pressed={active === "all"} onClick={() => setMakerId("all")}>
            Tout {products.length}
          </button>
          {makers.map(([id, name]) => (
            <button key={id} type="button" className="chip" aria-pressed={active === id} onClick={() => setMakerId(id)}>
              {name} {products.filter((p) => p.maker?.id === id).length}
            </button>
          ))}
        </div>
      ) : null}
      {shown.length === 0 ? <p className="text-sm text-ink-muted">Aucun accessoire trouvé.</p> : null}
      <ul className="space-y-2">
        {shown.map((product) => (
          <li key={product.id}>
            <Link href={`/admin/produits/${product.id}`} className="card flex items-center gap-3 p-2.5">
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
