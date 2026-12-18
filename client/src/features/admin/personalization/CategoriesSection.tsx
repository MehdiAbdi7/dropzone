"use client";

import { useState } from "react";
import { useCategoriesQuery, useUpdateCategoryMutation } from "@/features/admin/api/catalogApi";
import EditDialog from "@/features/admin/products/EditDialog";
import CategoryArt from "@/features/categories/CategoryArt";
import { countLabel } from "@/features/categories/labels";
import { errorMessage } from "@/lib/errors";
import type { Category } from "@/types/api";
import CompositionEditor, { MAX_PHOTOS } from "./CompositionEditor";
import PersonalizationCard from "./PersonalizationCard";

// La composition de photos de chaque catégorie (11/11). C'est la même sur l'accueil, dans la
// Boutique et partout où la catégorie s'affiche : on la règle une seule fois, ici. Elle
// réutilise le socle de l'accueil : mêmes routes de l'API (le socle « category-<id> »), même
// éditeur à la souris, mêmes lignes d'envoi de photo.
// La page ne montre qu'une carte par catégorie ; un clic ouvre la fenêtre de ses réglages.
// L'état d'une catégorie en une ligne, sur sa carte.
function cardMeta(category: Category): string {
  const count = category.photos.length;
  if (count > 0) {
    return `${count} photo${count > 1 ? "s" : ""}`;
  }
  return category.fallbackImage ? "Photo du dernier produit" : "Dessin de départ";
}

export default function CategoriesSection() {
  const { data: categories, isLoading, error } = useCategoriesQuery();
  // La catégorie dont la fenêtre est ouverte. On garde son numéro, pas l'objet : après un
  // enregistrement, la fenêtre relit la catégorie à jour dans la liste.
  const [openId, setOpenId] = useState<number | null>(null);

  if (isLoading) {
    return <p className="text-ink-muted">Chargement des catégories…</p>;
  }
  if (error || !categories) {
    return <p className="field-error">{errorMessage(error)}</p>;
  }
  const opened = categories.find((category) => category.id === openId);

  return (
    <section aria-labelledby="categories-admin-title" className="space-y-4">
      <div className="space-y-1">
        <h2 id="categories-admin-title" className="text-2xl">
          Les catégories
        </h2>
        <p className="text-ink-muted">
          La composition de photos de chaque catégorie, la même sur l&apos;accueil et dans la Boutique. La catégorie mise
          en avant prend la grande tuile de l&apos;accueil.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {categories.map((category) => (
          <li key={category.id}>
            <PersonalizationCard
              title={category.name}
              meta={cardMeta(category)}
              badge={category.featured ? "Mise en avant" : undefined}
              preview={<CategoryArt category={category} />}
              onOpen={() => setOpenId(category.id)}
            />
          </li>
        ))}
      </ul>
      <EditDialog open={Boolean(opened)} title={opened?.name ?? ""} onClose={() => setOpenId(null)}>
        {opened ? <CategoryEditor category={opened} /> : null}
      </EditDialog>
    </section>
  );
}

// Le contenu de la fenêtre d'une catégorie : la mise en avant, l'éditeur de la composition à
// gauche, les photos à droite.
function CategoryEditor({ category }: { category: Category }) {
  const [setFeatured, featuredState] = useUpdateCategoryMutation();
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Jusqu&apos;à {MAX_PHOTOS} photos sans fond (PNG ou WebP transparent), que tu poses sur le socle : glisse-les,
        tire le rond bleu du coin (ou le curseur) pour changer leur taille. Le socle est le même partout où la catégorie
        s&apos;affiche.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3">
        <p className="text-sm">
          {category.productCount > 0
            ? countLabel(category.kind, category.productCount)
            : "Aucun produit publié : la tuile est cachée de l'accueil."}
        </p>
        {category.featured ? (
          <span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue-ink">Mise en avant sur l&apos;accueil</span>
        ) : (
          <button
            type="button"
            className="btn btn-outline btn-small"
            disabled={category.productCount === 0 || featuredState.isLoading}
            onClick={() => setFeatured({ id: category.id, featured: true })}
          >
            {featuredState.isLoading ? "Enregistrement…" : "Mettre en avant sur l'accueil"}
          </button>
        )}
      </div>
      {featuredState.error ? <p className="field-error">{errorMessage(featuredState.error)}</p> : null}

      <CompositionEditor
        stage={`category-${category.id}`}
        photos={category.photos}
        emptyHint={
          category.fallbackImage
            ? "Sans photo, la tuile prend la photo du produit publié le plus récent."
            : "Sans photo ni produit avec une image, la tuile affiche un dessin."
        }
      />
    </div>
  );
}
