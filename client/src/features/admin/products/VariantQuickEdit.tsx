"use client";

import { useState } from "react";
import { useAdminProductQuery, type AdminProduct } from "@/features/admin/api/productsApi";
import ProductForm from "./ProductForm";
import { draftFromProduct } from "./productDraft";

type Target = { variantId?: number; condition?: "new" | "refurbished" };

// Une variante modifiée ou ajoutée sans quitter la page Produits (20/12, demande de Mehdi : le saut vers la fiche cassait
// le fil). La même fenêtre que dans la fiche, par-dessus le stock : fermée ou enregistrée, on retombe sur le stock.
export default function VariantQuickEdit({ productId, onClose, ...target }: Target & { productId: number; onClose: () => void }) {
  const { data: product } = useAdminProductQuery(productId);
  if (!product) return null;
  return <Form product={product} target={target} onClose={onClose} />;
}

// Le brouillon est construit une fois ; un ajout (neuf ou occasion) passe par la fenêtre « Ajouter au stock ».
function Form({ product, target, onClose }: { product: AdminProduct; target: Target; onClose: () => void }) {
  const [start] = useState(() => {
    const draft = draftFromProduct(product);
    return { draft, key: draft.variants.find((variant) => variant.id === target.variantId)?.key };
  });
  return (
    <ProductForm
      productId={product.id}
      initial={start.draft}
      ownReferences={product.variants.map((variant) => variant.reference)}
      initialVariantKey={start.key}
      initialLot={target.condition}
      variantOnly
      onDone={onClose}
    />
  );
}
