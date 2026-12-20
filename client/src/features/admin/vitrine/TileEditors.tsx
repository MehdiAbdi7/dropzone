"use client";

import { useUpdateCategoryMutation } from "@/features/admin/api/catalogApi";
import CompositionEditor, { MAX_PHOTOS } from "@/features/admin/personalization/CompositionEditor";
import { errorMessage } from "@/lib/errors";
import type { Category, CategoryPhoto } from "@/types/api";

// Le contenu de la fenêtre d'une catégorie (venu de la Personnalisation le 20/12) : la mise en avant sur l'accueil, et
// la composition de photos sur le socle, la même sur l'accueil et dans la Boutique.
export function CategoryEditor({ category }: { category: Category }) {
  const [setFeatured, featuredState] = useUpdateCategoryMutation();
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Jusqu&apos;à {MAX_PHOTOS} photos sans fond (PNG ou WebP transparent), que tu poses sur le socle : glisse-les, tire le
        rond bleu du coin pour changer leur taille.
      </p>
      {category.featured ? (
        <p className="text-sm font-semibold text-blue-ink">Mise en avant sur l&apos;accueil.</p>
      ) : (
        <button
          type="button"
          className="btn btn-secondary btn-small"
          disabled={category.productCount === 0 || featuredState.isLoading}
          onClick={() => setFeatured({ id: category.id, featured: true })}
        >
          {featuredState.isLoading ? "Enregistrement…" : "Mettre en avant sur l'accueil"}
        </button>
      )}
      {featuredState.error ? <p className="field-error">{errorMessage(featuredState.error)}</p> : null}
      <CompositionEditor
        stage={`category-${category.id}`}
        photos={category.photos}
        emptyHint={category.fallbackImage ? "Sans photo, la tuile prend la photo du produit publié le plus récent." : "Sans photo ni produit avec une image, la tuile affiche un dessin."}
      />
    </div>
  );
}

// La fenêtre d'un type d'accessoires : sa composition de photos.
export function TypeEditor({ id, photos }: { id: number; photos: CategoryPhoto[] }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Jusqu&apos;à {MAX_PHOTOS} photos sans fond (PNG ou WebP transparent), que tu poses sur le socle : glisse-les, tire le
        rond bleu du coin pour changer leur taille.
      </p>
      <CompositionEditor stage={`type-${id}`} photos={photos} emptyHint="Sans photo, la tuile prend la photo d'un article du type (un pack d'abord)." />
    </div>
  );
}
