"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import ProductForm from "@/features/admin/products/ProductForm";
import VariantQuickEdit from "@/features/admin/products/VariantQuickEdit";
import Loading from "@/features/admin/ui/Loading";
import { emptyDraft } from "@/features/admin/products/productDraft";

// « Créer la fiche » depuis le Catalogue arrive ici avec le modèle, sa catégorie, sa marque
// et son nom dans l'adresse : le formulaire est déjà rempli. « Nouvel accessoire » (page d'un
// type, 06/11) n'envoie que la catégorie et le type.
function NewProductForm() {
  const params = useSearchParams();
  const deviceModelId = Number(params.get("modele")) || null;
  const categoryId = Number(params.get("categorie"));
  const brandId = Number(params.get("marque"));
  // « Nouvel accessoire » depuis la page d'une marque d'accessoires : la marque est déjà choisie.
  const makerId = Number(params.get("fabricant")) || null;
  const prefill = categoryId && brandId ? { deviceModelId, categoryId, brandId, makerId, name: params.get("nom") ?? "" } : undefined;
  // Un modèle qui a déjà sa fiche : la fenêtre d'ajout de cette fiche, par-dessus le choix.
  const [existing, setExisting] = useState<number | null>(null);
  // Créé depuis le Stock (20/12) : le modèle et les variantes ; les photos et les textes se font ensuite dans la Vitrine.
  return (
    <>
      <ProductForm initial={emptyDraft(prefill)} part="stock" onExisting={setExisting} />
      {existing ? <VariantQuickEdit productId={existing} condition="new" onClose={() => setExisting(null)} /> : null}
    </>
  );
}

export default function NewProductPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl sm:text-xl">Nouveau produit</h1>
      <Suspense fallback={<Loading />}>
        <NewProductForm />
      </Suspense>
    </div>
  );
}
