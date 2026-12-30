"use client";

import { useCallback, useState } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import BrandName from "@/components/ui/BrandName";
import Field from "@/components/ui/Field";
import DevicePhoto from "@/features/admin/ui/DevicePhoto";
import { errorMessage } from "@/lib/errors";
import { useAnnounceBackStep } from "../BackStepContext";
import type { ProductKind } from "@/types/api";
import { useCreateModelMutation, useModelsQuery, type DeviceModel } from "@/features/admin/api/catalogApi";
import BrandField from "./BrandField";
import { bySeries } from "./seriesGroups";

const MAX_SHOWN = 12;

// La carte d'un modèle : la photo principale de sa fiche (la même que dans la Boutique), sinon le logo de sa marque.
function ModelCard({ model, selected, onChoose }: { model: DeviceModel; selected: boolean; onChoose: () => void }) {
  return (
    <button type="button" className="model-card" aria-pressed={selected} onClick={onChoose}>
      <span className="model-card-photo">
        {model.image ? <DevicePhoto name={model.name} src={model.image} alt="" sizes="140px" className="p-0" /> : <BrandLogo name={model.brand} size={32} />}
      </span>
      <span>{model.name.startsWith(model.brand) ? model.name : `${model.brand} ${model.name}`}</span>
      {model.productId ? <span className="text-xs font-medium text-ink-muted">Déjà une fiche</span> : null}
    </button>
  );
}

// Le choix du modèle d'appareil : une recherche dans la liste complète (iPhone,
// Galaxy, Pixel, MacBook…), filtrée par la sorte de la catégorie, et un ajout
// sur place si le modèle n'existe pas encore.
export default function ModelPicker({
  kind,
  value,
  onChange,
  browse = false,
  onBack,
}: {
  kind: ProductKind;
  value: number | null;
  onChange: (model: DeviceModel) => void;
  // « Nouveau produit » (27/12) : les modèles en cartes, les plus récents d'abord, triés par marque. Ailleurs (les pièces),
  // la recherche seule, pour ne pas charger la fenêtre.
  browse?: boolean;
  // En cartes : l'écran d'avant la marque, pour le bouton retour de la barre du haut.
  onBack?: () => void;
}) {
  const { data: models = [] } = useModelsQuery();
  const [createModel, { isLoading, error }] = useCreateModelMutation();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [brand, setBrand] = useState("");
  const [newBrand, setNewBrand] = useState(false);
  const [name, setName] = useState("");
  // L'année de sortie, obligatoire : elle range le modèle dans la Boutique.
  const [year, setYear] = useState("");
  const yearOk = /^\d{4}$/.test(year);
  const [maker, setMaker] = useState<string | null>(null);
  // Après la marque, la série (27/12, demande de Mehdi) : tous les modèles d'un coup, c'était trop.
  const [series, setSeries] = useState<string | null>(null);
  const toSeries = useCallback(() => setSeries(null), []);
  const toBrands = useCallback(() => setMaker(null), []);
  // Un seul annonceur : le retour recule d'un écran (modèles, séries, marques, puis l'écran d'avant).
  useAnnounceBackStep(browse ? (series ? toSeries : maker ? toBrands : (onBack ?? null)) : null);
  const chooseMaker = (name: string) => {
    setMaker(maker === name ? null : name);
    setSeries(null);
  };

  const ofKind = models.filter((model) => model.kind === kind);
  const selected = models.find((model) => model.id === value);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = ofKind.filter(
    (model) => (maker === null || model.brand === maker) && words.every((word) => `${model.brand} ${model.name}`.toLowerCase().includes(word)),
  );
  // En cartes : marque, puis série, puis ses modèles. Une recherche va droit aux modèles, comme une marque sans séries.
  const listing = browse && (maker !== null || words.length > 0);
  const groups = listing ? bySeries(found) : [];
  const pickSeries = words.length === 0 && groups.length > 1 && !groups.some((group) => group.name === series);
  const shown = words.length === 0 && series && !pickSeries ? groups.filter((group) => group.name === series) : groups;
  const brands = [...new Set(ofKind.map((model) => model.brand))];
  // Le formulaire d'ajout s'ouvre sur la marque qu'on regardait, ou sur « Nouvelle marque ».
  const openAdd = (name: string, typing: boolean) => {
    setBrand(name);
    setNewBrand(typing);
    setAdding(true);
  };
  const choose = (model: DeviceModel) => {
    onChange(model);
    setSearch("");
  };

  async function add() {
    try {
      const model = await createModel({ brand: brand.trim(), name: name.trim(), kind, releaseYear: Number(year) }).unwrap();
      onChange(model);
      setAdding(false);
      setBrand("");
      setNewBrand(false);
      setName("");
      setYear("");
    } catch {
      // Le message s'affiche sous le formulaire d'ajout.
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {selected && !browse ? (
        <p className="text-sm">
          Modèle choisi :{" "}
          <strong>
            <BrandName name={selected.brand} /> {selected.name}
          </strong>
        </p>
      ) : null}
      <Field id="model-search" label="Chercher un modèle">
        <input
          id="model-search"
          className="input"
          type="search"
          placeholder="15 pro max, galaxy s24, macbook air…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>
      {browse ? (
        <>
          <div role="group" aria-label="Marque" className="flex flex-wrap gap-2">
            {brands.map((name) => (
              <button key={name} type="button" className="chip" aria-pressed={maker === name} onClick={() => chooseMaker(name)}>
                <BrandName name={name} />
              </button>
            ))}
            <button type="button" className="chip add-new" onClick={() => openAdd("", true)}>
              + Nouvelle marque
            </button>
          </div>
          {/* Le « + » avant les modèles : on voit tout de suite qu'on peut en créer un. */}
          <button type="button" className="chip add-new self-start" onClick={() => openAdd(maker ?? "", brands.length === 0)}>
            + Nouveau modèle
          </button>
          {listing && pickSeries ? (
            <section className="space-y-2">
              <h3 className="text-sm font-bold text-blue-ink">Quelle série ?</h3>
              <div className="model-cards">
                {groups.map((group) => {
                  const shownModel = group.models.find((model) => model.image);
                  const photo = shownModel?.image;
                  return (
                    <button key={group.name} type="button" className="model-card" onClick={() => setSeries(group.name)}>
                      <span className="model-card-photo">
                        {photo ? <DevicePhoto name={shownModel?.name} src={photo} alt="" sizes="140px" className="p-0" /> : <BrandLogo name={group.models[0].brand} size={32} />}
                      </span>
                      <span>{group.name}</span>
                      <span className="text-xs font-medium text-ink-muted">
                        {group.models.length} modèle{group.models.length > 1 ? "s" : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : listing ? (
            <>
              {series && words.length === 0 && groups.length > 1 ? (
                <button type="button" className="chip self-start" onClick={toSeries}>
                  ← Toutes les séries
                </button>
              ) : null}
              {shown.map((group) => (
                <section key={group.name} className="space-y-2">
                  <h3 className="text-sm font-bold text-blue-ink">
                    {group.name} <span className="font-medium text-ink-muted">· {group.models.length}</span>
                  </h3>
                  <div className="model-cards">
                    {group.models.map((model) => (
                      <ModelCard key={model.id} model={model} selected={model.id === value} onChoose={() => choose(model)} />
                    ))}
                  </div>
                </section>
              ))}
            </>
          ) : (
            <p className="text-sm text-ink-muted">Touche une marque pour voir ses modèles, ou tape son nom dans la recherche.</p>
          )}
        </>
      ) : words.length > 0 ? (
        /* Rien tant qu'on ne tape pas (06/11) : la liste complète chargeait la fenêtre. */
        <div className="flex flex-wrap gap-2 rounded-lg border border-line p-2">
          {found.slice(0, MAX_SHOWN).map((model) => (
            <button key={model.id} type="button" className="chip" aria-pressed={model.id === value} onClick={() => choose(model)}>
              <BrandName name={model.brand} /> {model.name}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-ink-muted">{ofKind.length} modèles : tapez quelques lettres pour les trouver.</p>
      )}
      {!browse && words.length > 0 && found.length > MAX_SHOWN ? (
        <p className="text-xs text-ink-muted">{found.length - MAX_SHOWN} autres modèles : précisez la recherche.</p>
      ) : null}
      {(listing || (!browse && words.length > 0)) && found.length === 0 ? <p className="text-sm text-ink-muted">Aucun modèle trouvé.</p> : null}

      {adding ? (
        <div className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[1fr_7rem_auto] sm:items-end">
          <div className="sm:col-span-3">
            <BrandField
              brands={brands}
              value={brand}
              typing={newBrand}
              onChange={(name, typing) => {
                setBrand(name);
                setNewBrand(typing);
              }}
            />
          </div>
          <Field id="new-name" label="Nom du modèle">
            <input id="new-name" className="input" autoFocus={!newBrand} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field id="new-year" label="Année de sortie">
            <input
              id="new-year"
              className="input"
              inputMode="numeric"
              placeholder="2026"
              value={year}
              onChange={(event) => setYear(event.target.value.trim())}
            />
          </Field>
          <button
            type="button"
            className="btn btn-primary"
            onClick={add}
            disabled={isLoading || !brand.trim() || !name.trim() || !yearOk}
          >
            Ajouter
          </button>
          {error ? <p className="field-error sm:col-span-3">{errorMessage(error)}</p> : null}
        </div>
      ) : browse ? null : (
        <button type="button" className="chip add-new" onClick={() => openAdd("", brands.length === 0)}>
          + Nouveau modèle
        </button>
      )}
    </div>
  );
}
