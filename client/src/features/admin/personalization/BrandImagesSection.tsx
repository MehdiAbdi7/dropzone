"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import { DEVICE_KINDS } from "@/config/catalog";
import {
  useBrandsQuery,
  useCatalogBrandQuery,
  useCategoriesQuery,
  useMakersQuery,
  useUploadBrandLogoMutation,
  useUploadMakerLogoMutation,
  useUploadSeriesCoverMutation,
} from "@/features/admin/api/catalogApi";
import { errorMessage } from "@/lib/errors";

// Les images des rayons (venues du Rangement, 20/12) : les logos des marques et des types, et les couvertures des séries.
export default function BrandImagesSection() {
  const { data: brands = [], error } = useBrandsQuery();
  const { data: makers = [] } = useMakersQuery();
  const { data: categories = [] } = useCategoriesQuery();
  const [uploadBrand, brandState] = useUploadBrandLogoMutation();
  const [uploadMaker, makerState] = useUploadMakerLogoMutation();
  const deviceBrands = brands.filter((brand) => categories.some((category) => category.id === brand.categoryId && DEVICE_KINDS.includes(category.kind)));
  const [seriesBrand, setSeriesBrand] = useState<number | null>(null);
  const shown = seriesBrand ?? deviceBrands[0]?.id;
  const failure = error ?? brandState.error ?? makerState.error;

  return (
    <>
      <section aria-labelledby="logos-title" className="space-y-3">
        <h2 id="logos-title" className="text-2xl">
          Les logos
        </h2>
        <p className="text-ink-muted">Marques et types, tels qu&apos;ils apparaissent dans la Boutique. Toucher une image pour la changer.</p>
        {failure ? <p className="field-error">{errorMessage(failure)}</p> : null}
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {brands.map((brand) => (
            <li key={`brand-${brand.id}`}>
              <ImagePicker label={brand.name} onPick={(file) => uploadBrand({ id: brand.id, file })}>
                {brand.logoUrl ? <BrandLogo url={brand.logoUrl} size={28} /> : <span className="text-ink-muted">+</span>}
              </ImagePicker>
            </li>
          ))}
          {makers.map((maker) => (
            <li key={`maker-${maker.id}`}>
              <ImagePicker label={maker.name} onPick={(file) => uploadMaker({ id: maker.id, file })}>
                {maker.logoUrl ? <BrandLogo url={maker.logoUrl} size={28} /> : <span className="text-ink-muted">+</span>}
              </ImagePicker>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="covers-title" className="space-y-3">
        <h2 id="covers-title" className="text-2xl">
          Les couvertures des séries
        </h2>
        <div className="segmented" role="group" aria-label="Marque">
          {deviceBrands.map((brand) => (
            <button key={brand.id} type="button" aria-pressed={brand.id === shown} onClick={() => setSeriesBrand(brand.id)}>
              {brand.name}
            </button>
          ))}
        </div>
        {shown ? <SeriesCovers brandId={shown} /> : null}
      </section>
    </>
  );
}

function SeriesCovers({ brandId }: { brandId: number }) {
  const { data, error } = useCatalogBrandQuery(brandId);
  const [upload, state] = useUploadSeriesCoverMutation();
  const failure = error ?? state.error;
  return (
    <>
      {failure ? <p className="field-error">{errorMessage(failure)}</p> : null}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {data?.series.map((series) => (
          <li key={series.id}>
            <ImagePicker label={series.name} onPick={(file) => upload({ id: series.id, file })}>
              <span className="relative block h-20 w-full overflow-hidden rounded-lg bg-black">
                {series.coverUrl ? <Image src={series.coverUrl} alt="" fill sizes="240px" className="object-cover" /> : null}
              </span>
            </ImagePicker>
          </li>
        ))}
      </ul>
    </>
  );
}

// Un <label> autour du champ fichier : toucher la carte ouvre le sélecteur.
function ImagePicker({ label, onPick, children }: { label: string; onPick: (file: File) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-surface p-2 text-center text-sm focus-within:border-blue-ink hover:border-blue-ink">
      {children}
      <span className="w-full truncate">{label}</span>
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
