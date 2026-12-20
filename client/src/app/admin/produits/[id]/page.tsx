"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAdminProductQuery, useDeleteProductMutation } from "@/features/admin/api/productsApi";
import ImageManager from "@/features/admin/products/ImageManager";
import ProductPhoto from "@/features/admin/products/ProductPhoto";
import { useAnnounceBackStep } from "@/features/admin/BackStepContext";
import { productParent, productTrail } from "@/features/admin/products/productTrail";
import ProductForm from "@/features/admin/products/ProductForm";
import { draftFromProduct } from "@/features/admin/products/productDraft";
import { errorMessage } from "@/lib/errors";
import { OwnerOnly } from "@/features/admin/ReadOnly";

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const created = useSearchParams().get("cree") === "1";
  const photoError = useSearchParams().get("photoErreur") === "1";
  // `?liste=neuf` ou `?liste=occasion` : ouvre cette liste d'office (lien du Catalogue).
  const list = useSearchParams().get("liste");
  // `?variante=<id>` : ouvre cette variante d'office (une ligne du stock de la page Produits).
  const variant = useSearchParams().get("variante");
  const router = useRouter();
  const { data: product, isError } = useAdminProductQuery(Number(id));
  const [deleteProduct, { error: deleteError }] = useDeleteProductMutation();
  const [savedAt, setSavedAt] = useState<number | null>(null);
  // Venu du Stock, le bouton retour y ramène tel qu'on l'a laissé (11/12) ; sinon, à la série de l'appareil (au type
  // d'un accessoire). Seule une adresse du Stock est acceptée.
  const asked = useSearchParams().get("retour");
  const fromStock = asked && /^\/admin\/produits(\?|$)/.test(asked) ? asked : null;
  useAnnounceBackStep(product ? (fromStock ?? productParent(product)) : null);

  if (isError) {
    return <p role="alert">Ce produit est introuvable.</p>;
  }
  if (!product) {
    return <p className="text-ink-muted">Chargement…</p>;
  }

  return (
    <div className="max-w-5xl space-y-4 sm:space-y-6">
      {/* L'en-tête porte aussi la suppression (23/11) : un petit bouton rouge plutôt qu'une grande carte en bas. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* La photo du produit à côté du titre, modifiable d'un clic (24/11). */}
        <div className="flex min-w-0 items-center gap-4">
          {/* Sur téléphone, la ligne « Photos » de la fiche suffit : la place va aux lignes (05/12). */}
            <div className="hidden sm:block">
              <ProductPhoto productId={product.id} image={product.images[0]?.url ?? null} name={product.name} />
            </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-3xl">{product.name}</h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {product.status === "published" ? (
            <Link href={`/produits/${product.slug}`} className="btn btn-secondary btn-small" target="_blank">
              Voir sur la boutique
            </Link>
          ) : null}
          <OwnerOnly>
            <ConfirmDialog
              trigger="Supprimer"
              triggerClassName="btn btn-small border-red text-red hover:bg-red-soft"
              title={`Supprimer « ${product.name} » ?`}
              confirmLabel="Supprimer"
              onConfirm={async () => {
                try {
                  await deleteProduct(product.id).unwrap();
                  router.push("/admin/produits");
                } catch {
                  // Affiché sous l'en-tête.
                }
              }}
            >
              Ses variantes et ses photos seront supprimées. Les commandes passées restent intactes : elles ont recopié le nom, la
              référence et le prix. Cette action ne se défait pas.
            </ConfirmDialog>
          </OwnerOnly>
        </div>
      </div>
      {deleteError ? <p className="field-error">{errorMessage(deleteError)}</p> : null}
      {created ? (
        <p role="status" className="rounded-lg border border-blue-ink bg-blue-soft p-3 font-semibold">
          Produit créé. {photoError ? "La photo n’a pas pu être envoyée ; réessayez depuis la tuile Photos." : "Vous pouvez compléter ses photos depuis la tuile Photos."}
        </p>
      ) : null}

      {savedAt ? (
        <p role="status" className="rounded-lg border border-blue-ink bg-blue-soft p-3 font-semibold">
          Modifications enregistrées.
        </p>
      ) : null}

      {/* key : quand les variantes changent (une nouvelle reçoit son id du serveur),
          le formulaire repart des données relues, sinon il recréerait la variante. */}
      <ProductForm
        key={product.variants.map((variant) => variant.id).join("-")}
        productId={product.id}
        initial={draftFromProduct(product)}
        ownReferences={product.variants.map((variant) => variant.reference)}
        onSaved={() => setSavedAt(Date.now())}
        initialList={list === "neuf" ? "new" : list === "occasion" ? "used" : undefined}
        initialVariant={Number(variant) || undefined}
        trail={productTrail({ category: product.category, brand: product.brand ?? null, maker: product.maker ?? null, deviceModel: product.deviceModel ? { name: product.deviceModel.name, series: product.deviceModel.series ?? null } : null })}
        photos={{ count: product.images.length, cover: product.images[0]?.url ?? null, panel: <ImageManager product={product} /> }}
      />

    </div>
  );
}
