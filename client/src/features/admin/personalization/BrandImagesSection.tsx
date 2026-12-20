"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import { PencilIcon, PlusIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import { useReplaceMainImageMutation } from "@/features/admin/api/productsApi";
import {
  useBrandsQuery,
  useCatalogBrandQuery,
  useCatalogSeriesQuery,
  useCategoriesQuery,
  useMakersQuery,
  useUploadBrandLogoMutation,
  useUploadMakerLogoMutation,
  useUploadSeriesCoverMutation,
  type AdminBrand,
} from "@/features/admin/api/catalogApi";
import { errorMessage } from "@/lib/errors";

// Les images des rayons (20/12) : rangées comme la Boutique, une catégorie à la fois (demande de Mehdi : tout mélangé,
// Samsung six fois, n'était pas lisible). Un appareil : les logos de ses marques, puis les couvertures des séries d'une
// marque. Les accessoires : leurs types, puis les logos des marques d'un type.
export default function BrandImagesSection() {
  const { data: categories = [] } = useCategoriesQuery();
  const { data: brands = [], error } = useBrandsQuery();
  const [chosen, setChosen] = useState<number | null>(null);
  const category = categories.find((item) => item.id === chosen) ?? categories[0];
  if (error) return <p className="field-error">{errorMessage(error)}</p>;
  if (!category) return <p className="text-sm text-ink-muted">Chargement…</p>;
  const rows = brands.filter((brand) => brand.categoryId === category.id);
  return (
    <div className="space-y-6">
      <Pills label="Catégorie" items={categories} chosen={category.id} onChoose={setChosen} />
      {category.kind === "accessory" ? <Accessories types={rows} /> : <Devices key={category.id} brands={rows} />}
    </div>
  );
}

// Un appareil : ses marques, puis les séries de la marque choisie.
function Devices({ brands }: { brands: AdminBrand[] }) {
  const [upload, state] = useUploadBrandLogoMutation();
  const [chosen, setChosen] = useState<number | null>(null);
  const brand = brands.find((item) => item.id === chosen) ?? brands[0];
  return (
    <>
      <Block title="Logos des marques" hint="Tels qu'ils apparaissent dans la Boutique. Toucher un logo pour le changer." error={state.error}>
        <Grid>
          {brands.map((item) => (
            <LogoPicker key={item.id} label={item.name} url={item.logoUrl} onPick={(file) => upload({ id: item.id, file })} />
          ))}
        </Grid>
      </Block>
      {brand ? (
        <Block title="Séries et modèles" hint="L'image de chaque série, puis la photo de chaque modèle. Toucher une image pour la changer.">
          <Pills label="Marque" items={brands} chosen={brand.id} onChoose={setChosen} />
          <SeriesCovers key={brand.id} brandId={brand.id} />
        </Block>
      ) : null}
    </>
  );
}

// Les accessoires : leurs types (Chargeurs, Coques), puis les marques du type choisi (Anker, Apple).
function Accessories({ types }: { types: AdminBrand[] }) {
  const { data: makers = [] } = useMakersQuery();
  const [uploadType, typeState] = useUploadBrandLogoMutation();
  const [uploadMaker, makerState] = useUploadMakerLogoMutation();
  const [chosen, setChosen] = useState<number | null>(null);
  const type = types.find((item) => item.id === chosen) ?? types[0];
  const shown = makers.filter((maker) => maker.typeId === type?.id);
  return (
    <>
      <Block title="Images des types" hint="L'image de chaque type d'accessoires dans la Boutique." error={typeState.error}>
        <Grid>
          {types.map((item) => (
            <LogoPicker key={item.id} label={item.name} url={item.logoUrl} onPick={(file) => uploadType({ id: item.id, file })} />
          ))}
        </Grid>
      </Block>
      {type ? (
        <Block title="Logos des marques" hint="Les marques d'un type, une fois chacune." error={makerState.error}>
          <Pills label="Type" items={types} chosen={type.id} onChoose={setChosen} />
          {shown.length > 0 ? (
            <Grid>
              {shown.map((maker) => (
                <LogoPicker key={maker.id} label={maker.name} url={maker.logoUrl} onPick={(file) => uploadMaker({ id: maker.id, file })} />
              ))}
            </Grid>
          ) : (
            <p className="text-sm text-ink-muted">Aucune marque dans ce type.</p>
          )}
        </Block>
      ) : null}
    </>
  );
}

function SeriesCovers({ brandId }: { brandId: number }) {
  const { data, error } = useCatalogBrandQuery(brandId);
  const [upload, state] = useUploadSeriesCoverMutation();
  const [chosen, setChosen] = useState<number | null>(null);
  const failure = error ?? state.error;
  if (data && data.series.length === 0) return <p className="text-sm text-ink-muted">Aucune série dans cette marque.</p>;
  const series = data?.series.find((item) => item.id === chosen) ?? data?.series[0];
  return (
    <>
      <h3 className="pt-2 text-sm font-bold tracking-wide text-ink-muted uppercase">Couvertures</h3>
      {failure ? <p className="field-error">{errorMessage(failure)}</p> : null}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {data?.series.map((series) => (
          <li key={series.id}>
            <Picker label={series.name} empty={!series.coverUrl} onPick={(file) => upload({ id: series.id, file })}>
              <span className="relative block aspect-[16/7] w-full overflow-hidden rounded-lg bg-surface-2">
                {series.coverUrl ? <Image src={series.coverUrl} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" /> : <Empty />}
              </span>
            </Picker>
          </li>
        ))}
      </ul>
      {series && data ? (
        <>
          <h3 className="pt-2 text-sm font-bold tracking-wide text-ink-muted uppercase">Photos des modèles</h3>
          <Pills label="Série" items={data.series} chosen={series.id} onChoose={setChosen} />
          <SeriesModels seriesId={series.id} />
        </>
      ) : null}
    </>
  );
}

// Les modèles d'une série et leur photo, celle de leur affiche dans la Boutique (20/12, demande de Mehdi : la photo
// du modèle, pas celles des couleurs). Toucher une carte la remplace. Un modèle jamais mis en stock n'a pas encore de
// fiche, donc pas de photo : sa carte le dit.
function SeriesModels({ seriesId }: { seriesId: number }) {
  const { data } = useCatalogSeriesQuery(seriesId);
  const [replace, state] = useReplaceMainImageMutation();
  if (data && data.models.length === 0) return <p className="text-sm text-ink-muted">Aucun modèle dans cette série.</p>;
  return (
    <>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {data?.models.map((model) => {
          const product = model.product;
          const photo = (
            <span className="relative block aspect-square w-full overflow-hidden rounded-lg bg-surface-2">
              {product?.image ? <ProductImage src={product.image} alt="" sizes="120px" className="p-1" /> : product ? <Empty /> : null}
            </span>
          );
          return (
            <li key={model.id}>
              {product ? (
                <Picker label={model.name} empty={!product.image} onPick={(file) => replace({ id: product.id, file })}>
                  {photo}
                </Picker>
              ) : (
                <div className="flex h-full flex-col gap-2 rounded-xl border border-dashed border-line p-2 text-center text-sm text-ink-muted">
                  {photo}
                  <span className="w-full truncate font-semibold">{model.name}</span>
                  <span className="text-xs">Pas encore en stock</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

// Un titre, une phrase d'aide et son contenu.
function Block({ title, hint, error, children }: { title: string; hint: string; error?: unknown; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg">{title}</h2>
        <p className="text-sm text-ink-muted">{hint}</p>
      </div>
      {error ? <p className="field-error">{errorMessage(error)}</p> : null}
      {children}
    </section>
  );
}

function Pills({ label, items, chosen, onChoose }: { label: string; items: { id: number; name: string }[]; chosen: number; onChoose: (id: number) => void }) {
  return (
    <div role="group" aria-label={label} className="segmented">
      {items.map((item) => (
        <button key={item.id} type="button" aria-pressed={item.id === chosen} onClick={() => onChoose(item.id)}>
          {item.name}
        </button>
      ))}
    </div>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">{children}</ul>;
}

// Une carte de logo, toutes de la même taille : le logo centré dans sa zone, le nom dessous.
function LogoPicker({ label, url, onPick }: { label: string; url: string | null; onPick: (file: File) => void }) {
  return (
    <li>
      <Picker label={label} empty={!url} onPick={onPick}>
        <span className="grid h-14 w-full place-items-center rounded-lg bg-surface-2">{url ? <BrandLogo url={url} size={32} /> : <Empty />}</span>
      </Picker>
    </li>
  );
}

// La pastille ronde dans le coin de l'image : un crayon pour changer, un « + » pour ajouter. Exportée pour les fiches.
export function EditBadge({ add = false }: { add?: boolean }) {
  return (
    <span
      title={add ? "Ajouter" : "Modifier"}
      className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full border border-line bg-surface/90 text-ink shadow-sm backdrop-blur-sm transition-colors group-hover:border-blue-ink group-hover:bg-blue group-hover:text-white"
    >
      {add ? <PlusIcon size={14} /> : <PencilIcon size={14} />}
    </span>
  );
}

// Une image absente : un cadre en pointillés, le bouton « Ajouter » de la carte dit quoi faire.
function Empty() {
  return <span aria-hidden="true" className="block h-full w-full rounded-lg border border-dashed border-line" />;
}

// Un <label> autour du champ fichier : toucher la carte ouvre le sélecteur. Une pastille crayon (ou « + » quand l'image
// manque) posée sur l'image dit qu'on peut la changer (20/12, demande de Mehdi) ; toute la carte reste cliquable.
function Picker({ label, empty, onPick, children }: { label: string; empty: boolean; onPick: (file: File) => void; children: ReactNode }) {
  return (
    <label className="flex h-full group cursor-pointer flex-col gap-2 rounded-xl border border-line bg-surface p-2 text-center text-sm transition-colors focus-within:border-blue-ink hover:border-blue-ink">
      <span className="relative block">
        {children}
        <EditBadge add={empty} />
      </span>
      <span className="w-full truncate font-semibold">{label}</span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
          event.target.value = "";
        }}
      />
    </label>
  );
}
