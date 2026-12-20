"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import ProductImage from "@/components/ui/ProductImage";
import EditDialog from "@/features/admin/products/EditDialog";
import ModelColorsPanel from "@/features/admin/products/ModelColorsPanel";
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
        <Block title="Séries et modèles" hint="L'image de chaque série, puis les photos de chaque modèle, couleur par couleur.">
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
            <Picker label={series.name} onPick={(file) => upload({ id: series.id, file })}>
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

// Les modèles d'une série : toucher un modèle ouvre ses couleurs et leurs photos (celles de la Boutique).
function SeriesModels({ seriesId }: { seriesId: number }) {
  const { data } = useCatalogSeriesQuery(seriesId);
  const [open, setOpen] = useState<{ id: number; name: string } | null>(null);
  if (data && data.models.length === 0) return <p className="text-sm text-ink-muted">Aucun modèle dans cette série.</p>;
  return (
    <>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {data?.models.map((model) => (
          <li key={model.id}>
            <button
              type="button"
              className="flex h-full w-full flex-col gap-2 rounded-xl border border-line bg-surface p-2 text-center text-sm transition-colors hover:border-blue-ink"
              onClick={() => setOpen({ id: model.id, name: model.name })}
            >
              <span className="relative block aspect-square w-full overflow-hidden rounded-lg bg-surface-2">
                {model.product?.image ? <ProductImage src={model.product.image} alt="" sizes="120px" className="p-1" /> : <Empty />}
              </span>
              <span className="w-full truncate font-semibold">{model.name}</span>
              <span className="text-xs text-ink-muted">
                {model.colors.length} couleur{model.colors.length > 1 ? "s" : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <EditDialog open={open !== null} title={open ? `Photos · ${open.name}` : "Photos"} size="md" closeLabel="Fermer" closeIcon onClose={() => setOpen(null)}>
        {open ? <ModelColorsPanel modelId={open.id} /> : null}
      </EditDialog>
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
      <Picker label={label} onPick={onPick}>
        <span className="grid h-14 w-full place-items-center rounded-lg bg-surface-2">{url ? <BrandLogo url={url} size={32} /> : <Empty />}</span>
      </Picker>
    </li>
  );
}

// Une image absente : une invitation discrète, pas un « + » perdu.
function Empty() {
  return <span className="grid h-full w-full place-items-center text-xs text-ink-muted">Ajouter</span>;
}

// Un <label> autour du champ fichier : toucher la carte ouvre le sélecteur.
function Picker({ label, onPick, children }: { label: string; onPick: (file: File) => void; children: ReactNode }) {
  return (
    <label className="flex h-full cursor-pointer flex-col gap-2 rounded-xl border border-line bg-surface p-2 text-center text-sm transition-colors focus-within:border-blue-ink hover:border-blue-ink">
      {children}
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
