"use client";

import { useState } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import BrandName from "@/components/ui/BrandName";
import Field from "@/components/ui/Field";
import ProductImage from "@/components/ui/ProductImage";
import { useModelColorsQuery } from "@/features/admin/api/colorsApi";
import { errorMessage } from "@/lib/errors";
import type { ProductKind } from "@/types/api";
import { useCreateModelMutation, useModelsQuery, type DeviceModel } from "@/features/admin/api/catalogApi";

const MAX_SHOWN = 12;

// La carte d'un modèle : sa photo (celle d'une de ses couleurs, quand le magasin l'a mise), son nom.
function ModelCard({ model, selected, onChoose }: { model: DeviceModel; selected: boolean; onChoose: () => void }) {
  const { data } = useModelColorsQuery(model.id);
  const photo = data?.colors.find((color) => color.photoUrl)?.photoUrl;
  return (
    <button type="button" className="model-card" aria-pressed={selected} onClick={onChoose}>
      <span className="model-card-photo">
        {photo ? <ProductImage offline src={photo} alt="" sizes="140px" className="p-0" /> : <BrandLogo name={model.brand} size={32} />}
      </span>
      <span>
        {model.name.startsWith(model.brand) ? model.name : `${model.brand} ${model.name}`}
      </span>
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
}: {
  kind: ProductKind;
  value: number | null;
  onChange: (model: DeviceModel) => void;
  // « Nouveau produit » (27/12) : les modèles en cartes, les plus récents d'abord, triés par marque. Ailleurs (les pièces),
  // la recherche seule, pour ne pas charger la fenêtre.
  browse?: boolean;
}) {
  const { data: models = [] } = useModelsQuery();
  const [createModel, { isLoading, error }] = useCreateModelMutation();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [brand, setBrand] = useState("");
  const [name, setName] = useState("");
  // L'année de sortie, obligatoire : elle range le modèle dans la Boutique.
  const [year, setYear] = useState("");
  const yearOk = /^\d{4}$/.test(year);
  const [maker, setMaker] = useState<string | null>(null);

  const ofKind = models.filter((model) => model.kind === kind);
  const selected = models.find((model) => model.id === value);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = ofKind.filter(
    (model) => (maker === null || model.brand === maker) && words.every((word) => `${model.brand} ${model.name}`.toLowerCase().includes(word)),
  );
  const matches = browse ? [...found].sort((a, b) => (b.releaseYear ?? 0) - (a.releaseYear ?? 0)) : found;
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
      setName("");
      setYear("");
    } catch {
      // Le message s'affiche sous le formulaire d'ajout.
    }
  }

  return (
    <div className="space-y-3">
      {selected ? (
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
            {[null, ...new Set(ofKind.map((model) => model.brand))].map((name) => (
              <button key={name ?? "toutes"} type="button" className="chip" aria-pressed={maker === name} onClick={() => setMaker(name)}>
                {name ? <BrandName name={name} /> : "Toutes"}
              </button>
            ))}
          </div>
          <div className="model-cards">
            {matches.slice(0, MAX_SHOWN).map((model) => (
              <ModelCard key={model.id} model={model} selected={model.id === value} onChoose={() => choose(model)} />
            ))}
          </div>
        </>
      ) : words.length > 0 ? (
        /* Rien tant qu'on ne tape pas (06/11) : la liste complète chargeait la fenêtre. */
        <div className="flex flex-wrap gap-2 rounded-lg border border-line p-2">
          {matches.slice(0, MAX_SHOWN).map((model) => (
            <button key={model.id} type="button" className="chip" aria-pressed={model.id === value} onClick={() => choose(model)}>
              <BrandName name={model.brand} /> {model.name}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-ink-muted">{ofKind.length} modèles : tapez quelques lettres pour les trouver.</p>
      )}
      {(browse || words.length > 0) && matches.length > MAX_SHOWN ? (
        <p className="text-xs text-ink-muted">{matches.length - MAX_SHOWN} autres modèles : précisez la recherche.</p>
      ) : null}
      {(browse || words.length > 0) && matches.length === 0 ? <p className="text-sm text-ink-muted">Aucun modèle trouvé.</p> : null}

      {adding ? (
        <div className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[1fr_2fr_7rem_auto] sm:items-end">
          <Field id="new-brand" label="Marque">
            <input id="new-brand" className="input" value={brand} onChange={(event) => setBrand(event.target.value)} />
          </Field>
          <Field id="new-name" label="Nom du modèle">
            <input id="new-name" className="input" value={name} onChange={(event) => setName(event.target.value)} />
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
          {error ? <p className="field-error sm:col-span-4">{errorMessage(error)}</p> : null}
        </div>
      ) : (
        <button type="button" className="text-sm font-semibold text-blue-ink underline" onClick={() => setAdding(true)}>
          Le modèle n&apos;est pas dans la liste ? L&apos;ajouter
        </button>
      )}
    </div>
  );
}
