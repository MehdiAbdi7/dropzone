"use client";

import { useState } from "react";
import { typeTiles } from "@/features/accessories/filters";
import TypeArt from "@/features/accessories/TypeArt";
import { useAccessoryCatalogQuery, useCategoriesQuery } from "@/features/admin/api/catalogApi";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import type { Category } from "@/types/api";
import CompositionEditor, { MAX_PHOTOS } from "./CompositionEditor";
import PersonalizationCard from "./PersonalizationCard";

// La tuile de chaque type d'accessoires (18/12, demande de Mehdi : le même concept que les catégories). Seuls les types
// qui ont un article publié sont listés : les autres n'ont pas de tuile dans la Boutique.
export default function AccessoryTypesSection() {
  const { data: categories } = useCategoriesQuery();
  return (categories ?? [])
    .filter((category) => category.kind === "accessory" && category.productCount > 0)
    .map((category) => <TypesOf key={category.id} category={category} />);
}

function TypesOf({ category }: { category: Category }) {
  const { data: catalog, error } = useAccessoryCatalogQuery(category.slug);
  // Le numéro du type ouvert, pas l'objet : après un envoi, la fenêtre relit le type à jour.
  const [openId, setOpenId] = useState<number | null>(null);

  if (error) {
    return <p className="field-error">{errorMessage(error)}</p>;
  }
  if (!catalog) {
    return <p className="text-ink-muted">Chargement des types…</p>;
  }
  const tiles = typeTiles(catalog);
  const opened = catalog.types.find((type) => type.id === openId);
  const titleId = `types-${category.id}-title`;

  return (
    <section aria-labelledby={titleId} className="space-y-4">
      <div className="space-y-1">
        <h2 id={titleId} className="text-2xl">
          Les types : {category.name}
        </h2>
        <p className="text-ink-muted">La composition de photos de la tuile de chaque type, sur la page de la catégorie.</p>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {catalog.types.map((type) => (
          <li key={type.id}>
            <PersonalizationCard
              title={type.name}
              meta={type.photos.length > 0 ? `${type.photos.length} photo${type.photos.length > 1 ? "s" : ""}` : "Photo d'un article"}
              preview={<TypeArt photos={type.photos} image={tiles.find((tile) => tile.slug === type.slug)?.image ?? null} sizes="360px" />}
              onOpen={() => setOpenId(type.id)}
            />
          </li>
        ))}
      </ul>
      <EditDialog open={Boolean(opened)} title={opened?.name ?? ""} onClose={() => setOpenId(null)}>
        {opened ? (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">
              Jusqu&apos;à {MAX_PHOTOS} photos sans fond (PNG ou WebP transparent), que tu poses sur le socle : glisse-les,
              tire le rond bleu du coin (ou le curseur) pour changer leur taille.
            </p>
            <CompositionEditor
              stage={`type-${opened.id}`}
              photos={opened.photos}
              emptyHint="Sans photo, la tuile prend la photo d'un article du type (un pack d'abord)."
            />
          </div>
        ) : null}
      </EditDialog>
    </section>
  );
}
