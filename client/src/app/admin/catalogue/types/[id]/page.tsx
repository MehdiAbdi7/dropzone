"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import { useAdminProductsQuery } from "@/features/admin/api/productsApi";
import { useBrandsQuery, useCatalogQuery, useMakersQuery } from "@/features/admin/api/catalogApi";
import AccessoryRows from "@/features/admin/accessory/AccessoryRows";
import MakersEditor from "@/features/admin/MakersEditor";
import EditDialog from "@/features/admin/products/EditDialog";
import { AdminBreadcrumb } from "@/features/admin/BackStepContext";
import { errorMessage } from "@/lib/errors";
import { CanEdit } from "@/features/admin/ReadOnly";

// Un type d'accessoires du Catalogue (06/11) : Catalogue › Accessoires › Coques. Ses produits
// en lignes compactes (05/12, `AccessoryRows`) filtrées par marque, « Nouvel accessoire » (formulaire
// produit déjà rangé dans la catégorie, le type et la marque) et en bas l'éditeur des marques du type.
// Un type est une ligne de `brands` d'une catégorie d'accessoires.
export default function CatalogAccessoryTypePage() {
  const id = Number(useParams<{ id: string }>().id);
  const { data: brands, isLoading: brandsLoading } = useBrandsQuery();
  const { data: categories } = useCatalogQuery();
  const { data: allMakers = [] } = useMakersQuery();
  // 50 au plus, la limite de l'API : bien assez pour un type d'accessoires.
  const { data: page, isLoading, error } = useAdminProductsQuery({ brand: id, limit: 50, page: 1 });
  const [makersOpen, setMakersOpen] = useState(false);

  const type = brands?.find((brand) => brand.id === id);
  const category = categories?.find((item) => item.id === type?.categoryId);

  if (brandsLoading || isLoading) {
    return <p className="text-ink-muted">Chargement…</p>;
  }
  if (!type || error) {
    return <p className="field-error">{error ? errorMessage(error) : "Type introuvable"}</p>;
  }
  const products = page?.data ?? [];
  const makers = allMakers.filter((maker) => maker.typeId === id);
  const newHref = (makerId?: number) =>
    `/admin/produits/nouveau?categorie=${type.categoryId}&marque=${type.id}${makerId ? `&fabricant=${makerId}` : ""}`;

  return (
    <div className="max-w-5xl space-y-6">
      <AdminBreadcrumb
        items={[
          { label: "Catalogue", href: "/admin/catalogue" },
          ...(category ? [{ label: category.name, href: `/admin/catalogue/${category.id}` }] : []),
          { label: type.name },
        ]}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          {type.logoUrl ? (
            <span className="grid size-12 place-items-center rounded-full bg-surface-2">
              <BrandLogo url={type.logoUrl} size={26} />
            </span>
          ) : null}
          <div className="space-y-1">
            <h1 className="text-3xl">{type.name}</h1>
            <p className="text-ink-muted">
              {products.length} accessoire{products.length > 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <CanEdit>
          <div className="flex flex-wrap gap-2">
            {category ? (
              <Link href={`/admin/catalogue/${category.id}#marques`} className="btn btn-secondary btn-small">
                Renommer ou supprimer le type
              </Link>
            ) : null}
            <Link href={newHref()} className="btn btn-primary btn-small">
              + Nouvel accessoire
            </Link>
          </div>
        </CanEdit>
      </div>

      {products.length === 0 && makers.length === 0 ? (
        <div className="card space-y-3 p-6 text-center">
          <p className="font-semibold">Aucun accessoire dans ce type pour l&apos;instant.</p>
          <CanEdit>
            <Link href={newHref()} className="btn btn-primary">
              Créer le premier
            </Link>
          </CanEdit>
        </div>
      ) : (
        <AccessoryRows products={products} makers={makers} newHref={newHref} />
      )}

      {/* Créer et modifier les marques du type : un bouton, une fenêtre (refonte du 18/11). */}
      <CanEdit>
        <div id="marques" className="scroll-mt-6">
          <button type="button" className="btn btn-secondary" onClick={() => setMakersOpen(true)}>
            Créer et modifier les marques
          </button>
        </div>
      </CanEdit>
      <EditDialog open={makersOpen} title="Créer et modifier les marques" onClose={() => setMakersOpen(false)}>
        <p className="text-sm text-ink-muted">
          La Boutique montre d&apos;abord les marques du type (Apple, Samsung, Anker…), puis les affiches de leurs produits. Une marque
          sans produit publié n&apos;apparaît pas.
        </p>
        <MakersEditor typeId={type.id} typeName={type.name} />
      </EditDialog>
    </div>
  );
}
