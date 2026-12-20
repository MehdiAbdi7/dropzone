"use client";

import { useAdminProductQuery } from "@/features/admin/api/productsApi";
import ProductForm from "./ProductForm";
import { draftFromProduct } from "./productDraft";

// Une variante modifiée sans quitter la page Produits (20/12, demande de Mehdi : le saut vers la fiche cassait le fil).
// La même fenêtre que dans la fiche, par-dessus le stock : fermée ou enregistrée, on retombe sur le stock du produit.
export default function VariantQuickEdit({ productId, variantId, onClose }: { productId: number; variantId: number; onClose: () => void }) {
  const { data: product } = useAdminProductQuery(productId);
  if (!product) return null;
  return (
    <ProductForm
      productId={product.id}
      initial={draftFromProduct(product)}
      ownReferences={product.variants.map((variant) => variant.reference)}
      initialVariant={variantId}
      variantOnly
      onDone={onClose}
    />
  );
}
