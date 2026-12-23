"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { DialogFooter } from "@/components/ui/DialogFooter";
import Field from "@/components/ui/Field";
import { DEVICE_KINDS, KIND_LABELS } from "@/config/catalog";
import BrandsEditor from "@/features/admin/BrandsEditor";
import MakersEditor from "@/features/admin/MakersEditor";
import {
  useCatalogBrandQuery,
  useCatalogCategoryQuery,
  useCatalogQuery,
  useCreateCategoryMutation,
  useCreateSeriesMutation,
  useDeleteBrandMutation,
  useDeleteCategoryMutation,
  useDeleteMakerMutation,
  useDeleteSeriesMutation,
  useMakersQuery,
  useUpdateCategoryMutation,
} from "@/features/admin/api/catalogApi";
import { useAdminProductsQuery } from "@/features/admin/api/productsApi";
import EditDialog from "@/features/admin/products/EditDialog";
import { CanEdit } from "@/features/admin/ReadOnly";
import { errorMessage } from "@/lib/errors";
import type { ProductKind } from "@/types/api";
import { ALL, blockedBy, type Selection } from "./selection";
import SeriesEditor from "./SeriesEditor";
import UnassignedAlert from "./UnassignedAlert";

type Actions = {
  title: string;
  path: string;
  add?: { label: string; title: string; window: (close: () => void) => ReactNode };
  edit?: ReactNode;
  // La raison qui empêche de supprimer (null : on peut), et la suppression.
  remove?: { blocked: string | null; run: () => Promise<unknown>; error?: unknown };
};

// L'en-tête de la liste : le rayon ouvert, et ses boutons toujours au même endroit (« + » pour le niveau du dessous,
// « Modifier », « Supprimer »).
export default function RayonHeader({
  selection,
  onSelect,
  rootTitle,
  aside,
}: {
  selection: Selection;
  onSelect: (selection: Selection) => void;
  // Le titre tout en haut, donné par la Vitrine, seule à ajouter, modifier et supprimer un rayon depuis le 20/12
  // (demande de Mehdi : pas deux fois les mêmes boutons). Sans lui (le Stock), l'en-tête ne fait que nommer le rayon.
  rootTitle?: string;
  // Ce qui se colle au bout de la ligne du titre (le Stock y met le choix Tableau ou Cartes).
  aside?: ReactNode;
}) {
  const { data: categories = [] } = useCatalogQuery();
  const category = categories.find((item) => item.slug === selection.category);
  const { data: categoryPage } = useCatalogCategoryQuery(category?.id ?? 0, { skip: !category });
  const brand = category ? categoryPage?.brands.find((item) => item.id === selection.brand) : undefined;
  const device = category ? DEVICE_KINDS.includes(category.kind) : false;
  const { data: brandPage } = useCatalogBrandQuery(brand?.id ?? 0, { skip: !brand || !device });
  const series = brand && device ? brandPage?.series.find((item) => item.id === selection.series) : undefined;
  const { data: makers = [] } = useMakersQuery();
  const maker = brand ? makers.find((item) => item.id === selection.maker) : undefined;
  // Le nombre de produits d'une série, sans les filtres de la liste.
  const { data: seriesProducts } = useAdminProductsQuery({ series: series?.id, limit: 1, page: 1 }, { skip: !series });

  const [removeCategory, categoryState] = useDeleteCategoryMutation();
  const [removeBrand, brandState] = useDeleteBrandMutation();
  const [removeSeries, seriesState] = useDeleteSeriesMutation();
  const [removeMaker, makerState] = useDeleteMakerMutation();
  const [open, setOpen] = useState<"add" | "edit" | null>(null);
  const close = () => setOpen(null);
  // Après une suppression, on remonte d'un niveau.
  const up = (to: Partial<Selection>) => () => onSelect({ ...selection, ...to });

  let actions: Actions = {
    title: rootTitle ?? "Tous les produits",
    path: "",
    add: { label: "+ Catégorie", title: "Nouvelle catégorie", window: (done) => <NewCategory onDone={done} /> },
  };
  if (series && brand && category) {
    actions = {
      title: series.name,
      path: `${category.name} › ${brand.name}`,
      edit: <SeriesEditor key={series.id} id={series.id} />,
      remove: {
        blocked: blockedBy({ products: seriesProducts?.pagination.total }),
        run: () => removeSeries(series.id).unwrap().then(up({ series: null })),
        error: seriesState.error,
      },
    };
  } else if (maker && brand && category) {
    actions = {
      title: maker.name,
      path: `${category.name} › ${brand.name}`,
      edit: <MakersEditor typeId={brand.id} typeName={brand.name} only={maker.id} />,
      remove: { blocked: blockedBy({ products: maker.productCount }), run: () => removeMaker(maker.id).unwrap().then(up({ maker: null })), error: makerState.error },
    };
  } else if (brand && category) {
    actions = {
      title: brand.name,
      path: category.name,
      add: device
        ? {
            label: "+ Série",
            title: "Nouvelle série",
            window: (done) => (
              <NewSeries
                brandId={brand.id}
                onDone={(id) => {
                  done();
                  onSelect({ ...selection, series: id });
                }}
              />
            ),
          }
        : { label: "+ Marque", title: "Les marques du type", window: () => <MakersEditor typeId={brand.id} typeName={brand.name} /> },
      edit: <BrandsEditor categoryId={category.id} isDevice={device} only={brand.id} />,
      remove: {
        blocked: blockedBy({ products: brand.productCount, series: brand.seriesCount }),
        run: () => removeBrand(brand.id).unwrap().then(up({ brand: null })),
        error: brandState.error,
      },
    };
  } else if (category) {
    actions = {
      title: category.name,
      path: "",
      add: {
        label: device ? "+ Marque" : "+ Type",
        title: device ? "Les marques" : "Les types",
        window: () => <BrandsEditor categoryId={category.id} isDevice={device} />,
      },
      edit: <RenameCategory key={category.id} id={category.id} current={category.name} />,
      remove: {
        blocked: blockedBy({ products: category.productCount, series: category.seriesCount }),
        run: () => removeCategory(category.id).unwrap().then(() => onSelect(ALL)),
        error: categoryState.error,
      },
    };
  }
  const { title, path } = actions;
  const { add, edit, remove } = rootTitle ? actions : ({} as Partial<Actions>);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-32 flex-1">
          {path ? <p className="text-xs text-ink-muted">{path}</p> : null}
          <h2 className="truncate text-xl">{title}</h2>
        </div>
        {aside}
        <CanEdit>
          <div className="flex flex-wrap items-center gap-2 empty:hidden">
            {add ? (
              <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen("add")}>
                {add.label}
              </button>
            ) : null}
            {edit ? (
              <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen("edit")}>
                Modifier
              </button>
            ) : null}
            {!remove ? null : remove.blocked ? (
              <button type="button" className="btn btn-danger btn-small" disabled title={remove.blocked}>
                Supprimer
              </button>
            ) : (
              <ConfirmDialog
                trigger="Supprimer"
                triggerClassName="btn btn-danger btn-small"
                title={`Supprimer « ${title} » ?`}
                confirmLabel="Supprimer"
                onConfirm={() => void remove.run().catch(() => {})}
              >
                Ce rayon est vide. La suppression ne se défait pas.
              </ConfirmDialog>
            )}
          </div>
        </CanEdit>
      </div>
      {/* La raison est écrite : au doigt, l'infobulle d'un bouton grisé ne s'ouvre pas. */}
      <CanEdit>{remove?.blocked ? <p className="text-right text-xs text-ink-muted">Suppression impossible : {remove.blocked}.</p> : null}</CanEdit>
      {remove?.error ? <p className="field-error">{errorMessage(remove.error)}</p> : null}
      {brandPage && brand && !series && brandPage.unassigned.length > 0 ? <UnassignedAlert data={brandPage} /> : null}

      <EditDialog open={open === "add" && Boolean(add)} title={add?.title ?? ""} onClose={close}>
        {add?.window(close)}
      </EditDialog>
      <EditDialog open={open === "edit" && Boolean(edit)} title={`Modifier « ${title} »`} onClose={close}>
        {edit}
      </EditDialog>
    </div>
  );
}

function NewCategory({ onDone }: { onDone: () => void }) {
  const formId = useId();
  const [create, state] = useCreateCategoryMutation();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ProductKind>("accessory");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      await create({ name, kind }).unwrap();
      onDone();
    } catch {
      // Affiché sous le formulaire.
    }
  }

  return (
    <form id={formId} onSubmit={onSubmit} className="space-y-3">
      <Field id="category-name" label="Nom">
        <input id="category-name" className="input" value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field id="category-kind" label="Sorte">
        <select id="category-kind" className="input" value={kind} onChange={(event) => setKind(event.target.value as ProductKind)}>
          {(Object.keys(KIND_LABELS) as ProductKind[]).map((value) => (
            <option key={value} value={value}>
              {KIND_LABELS[value]}
            </option>
          ))}
        </select>
      </Field>
      <DialogFooter>
        <button type="submit" form={formId} className="btn btn-primary" disabled={state.isLoading || name.trim().length < 2}>
          Créer
        </button>
      </DialogFooter>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
    </form>
  );
}

function NewSeries({ brandId, onDone }: { brandId: number; onDone: (id: number) => void }) {
  const formId = useId();
  const [create, state] = useCreateSeriesMutation();
  const [name, setName] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      const created = await create({ brandId, name }).unwrap();
      setName("");
      onDone(created.id);
    } catch {
      // Affiché sous le champ.
    }
  }

  return (
    <form id={formId} onSubmit={onSubmit} className="space-y-3">
      <Field id="series-name" label="Nom de la série">
        <input id="series-name" className="input" placeholder="iPhone 19" value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <DialogFooter>
        <button type="submit" form={formId} className="btn btn-primary" disabled={state.isLoading || !name.trim()}>
          Créer la série
        </button>
      </DialogFooter>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
    </form>
  );
}

function RenameCategory({ id, current }: { id: number; current: string }) {
  const [update, state] = useUpdateCategoryMutation();
  const [name, setName] = useState(current);
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-48 flex-1">
        <span className="label">Nom</span>
        <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button type="button" className="btn btn-secondary" disabled={name === current || name.trim().length < 2 || state.isLoading} onClick={() => update({ id, name })}>
        Renommer
      </button>
      {state.error ? <p className="field-error w-full">{errorMessage(state.error)}</p> : null}
    </div>
  );
}
