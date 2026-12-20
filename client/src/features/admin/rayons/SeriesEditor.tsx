"use client";

import { useRef, useState, type FormEvent } from "react";
import { useCatalogSeriesQuery, useCreateModelMutation, useRenameSeriesMutation, useSetSeriesModelsMutation, type AdminSeriesPage } from "@/features/admin/api/catalogApi";
import SeriesModelRow from "@/features/admin/catalog/SeriesModelRow";
import { moveItem } from "@/features/admin/catalog/reorder";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";

// « Modifier » une série (page « Produits ») : son nom, puis ses modèles dans l'ordre de l'affiche. La couverture se règle
// dans Personnalisation.
export default function SeriesEditor({ id }: { id: number }) {
  const { data, error } = useCatalogSeriesQuery(id);
  if (!data) {
    return <p className={error ? "field-error" : "text-ink-muted"}>{error ? errorMessage(error) : "Chargement…"}</p>;
  }
  return <Editor data={data} />;
}

function Editor({ data }: { data: AdminSeriesPage }) {
  const { series, models, candidates } = data;
  const [setModels, setState] = useSetSeriesModelsMutation();
  const [rename, renameState] = useRenameSeriesMutation();
  const [name, setName] = useState(series.name);
  const dragged = useRef<number | null>(null);
  const ids = models.map((model) => model.id);
  const error = setState.error ?? renameState.error;

  const save = (modelIds: number[]) => setModels({ id: series.id, modelIds });
  const move = (from: number, to: number) => {
    const next = moveItem(ids, from, to);
    if (next !== ids) {
      save(next);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-48 flex-1">
          <span className="label">Nom de la série</span>
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <button type="button" className="btn btn-secondary" disabled={name.trim() === "" || name === series.name} onClick={() => rename({ id: series.id, name })}>
          Renommer
        </button>
        <a href={`/boutique/${series.category.slug}/${series.brand.slug}/${series.slug}`} target="_blank" rel="noreferrer" className="btn btn-secondary">
          Voir la boutique ↗
        </a>
      </div>
      {error ? <p className="field-error">{errorMessage(error)}</p> : null}
      <p className="text-sm text-ink-muted">Fais glisser une carte pour changer l&apos;ordre de l&apos;affiche (« ⋯ » sur téléphone).</p>
      <ol className="space-y-3">
        {models.map((model, index) => (
          <SeriesModelRow
            key={model.id}
            model={model}
            index={index}
            count={models.length}
            newProductHref={`/admin/produits/nouveau?modele=${model.id}&categorie=${series.category.id}&marque=${series.brand.id}&nom=${encodeURIComponent(model.name)}`}
            onMove={move}
            onRemove={() => save(ids.filter((modelId) => modelId !== model.id))}
            onDragStart={() => {
              dragged.current = index;
            }}
            onDrop={() => {
              if (dragged.current !== null) {
                move(dragged.current, index);
                dragged.current = null;
              }
            }}
          />
        ))}
      </ol>
      <AddModel data={data} onAdd={(modelId) => save([...ids, modelId])} candidates={candidates} />
    </div>
  );
}

// « + Ajouter un modèle à la série » : un modèle existant sans série, du même fabricant,
// ou un nouveau modèle créé ici puis rangé en fin de série.
function AddModel({
  data,
  candidates,
  onAdd,
}: {
  data: AdminSeriesPage;
  candidates: AdminSeriesPage["candidates"];
  onAdd: (modelId: number) => void;
}) {
  const { series } = data;
  const [createModel, createState] = useCreateModelMutation();
  const [picked, setPicked] = useState("");
  const [name, setName] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const maker = series.brand.makerName;
  const [open, setOpen] = useState(false);
  // Ajouter un modèle ferme la fenêtre : on revoit la liste des modèles de la série.
  const addAndClose = (modelId: number) => {
    onAdd(modelId);
    setOpen(false);
  };

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (!maker) {
      return;
    }
    try {
      const created = await createModel({ brand: maker, name, kind: series.category.kind, releaseYear: Number(year) }).unwrap();
      addAndClose(created.id);
      setName("");
    } catch {
      // Affiché sous le formulaire.
    }
  }

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
        Ajouter un modèle à la série
      </button>
      <EditDialog open={open} title="Ajouter à la série" onClose={() => setOpen(false)} closeLabel="Annuler">
    <section aria-labelledby="add-model-title" className="space-y-3">
      <div>
        <h3 id="add-model-title" className="text-lg font-bold">Ajouter à la série</h3>
        <p className="mt-1 text-sm text-ink-muted">Choisis un modèle existant ou crée une nouvelle référence.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {candidates.length > 0 ? (
          <div className="card space-y-3 p-4">
            <div>
              <p className="font-semibold">Modèle existant</p>
              <p className="text-xs text-ink-muted">Ranger un modèle déjà connu dans cette série.</p>
            </div>
            <label>
              <span className="sr-only">Choisir un modèle existant</span>
              <select className="input" value={picked} onChange={(event) => setPicked(event.target.value)}>
                <option value="">Choisir un modèle…</option>
                {candidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}{candidate.releaseYear ? ` (${candidate.releaseYear})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn btn-secondary min-h-10 w-full justify-center"
              disabled={!picked}
              onClick={() => {
                addAndClose(Number(picked));
                setPicked("");
              }}
            >
              Ajouter le modèle
            </button>
          </div>
        ) : null}
        {maker ? (
          <form onSubmit={onCreate} className="card space-y-3 p-4">
            <div>
              <p className="font-semibold">Nouveau modèle</p>
              <p className="text-xs text-ink-muted">Marque : {maker}</p>
            </div>
            <label>
              <span className="label">Nom du modèle</span>
              <input className="input" placeholder="iPhone 19 Pro" value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <div className="flex items-end gap-2">
              <label className="min-w-0 flex-1">
                <span className="label">Année de sortie</span>
                <input className="input" inputMode="numeric" value={year} onChange={(event) => setYear(event.target.value)} />
              </label>
              <button
                type="submit"
                className="btn btn-primary min-h-10 shrink-0"
                disabled={createState.isLoading || name.trim() === "" || !/^\d{4}$/.test(year)}
              >
                {createState.isLoading ? "Création…" : "Créer et ajouter"}
              </button>
            </div>
            {createState.error ? <p className="field-error">{errorMessage(createState.error)}</p> : null}
          </form>
        ) : (
          <p className="card self-stretch p-4 text-sm text-ink-muted">
            Cette marque n&apos;a pas de fabricant renseigné. Ajoute-le avec « Modifier » sur la marque, pour créer un modèle ici.
          </p>
        )}
      </div>
    </section>
      </EditDialog>
    </>
  );
}
