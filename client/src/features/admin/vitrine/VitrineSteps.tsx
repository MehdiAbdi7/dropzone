"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ImageIcon } from "@/components/ui/icons";
import BrandLogo from "@/components/ui/BrandLogo";
import { hasLogo } from "@/config/brandLogos";
import ProductImage from "@/components/ui/ProductImage";
import DevicePhoto from "@/features/admin/ui/DevicePhoto";
import { typeTiles } from "@/features/accessories/filters";
import TypeArt from "@/features/accessories/TypeArt";
import {
  useAccessoryCatalogQuery,
  useCatalogBrandQuery,
  useCatalogCategoryQuery,
  useCatalogSeriesQuery,
  useCategoriesQuery,
  useMakersQuery,
  useSetSeriesModelsMutation,
  useUploadBrandLogoMutation,
  useUploadMakerLogoMutation,
  useUploadSeriesCoverMutation,
} from "@/features/admin/api/catalogApi";
import { useAdminProductsQuery, useReplaceMainImageMutation, type AdminProductRow } from "@/features/admin/api/productsApi";
import { useUploadStagePhotoMutation } from "@/features/admin/api/stageApi";
import EmptyState from "@/features/admin/ui/EmptyState";
import Loading from "@/features/admin/ui/Loading";
import EditDialog from "@/features/admin/products/EditDialog";
import { AddModel } from "@/features/admin/rayons/SeriesEditor";
import CategoryGrid from "@/features/categories/CategoryGrid";
import { errorMessage } from "@/lib/errors";
import type { Category } from "@/types/api";
import { NoImage, PhotoPencil, Tile, TileGrid, WindowPencil } from "./Tile";
import { CategoryEditor } from "./TileEditors";
import { ficheHref, vitrineHref } from "./vitrineHref";

// Les étapes de la Vitrine, dans l'ordre de la Boutique. Un appareil : catégorie, marque, série, modèle, fiche. Un
// accessoire : catégorie, type, marque, article, fiche.

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

function Wait({ error, empty }: { error?: unknown; empty?: string }) {
  if (error) return <p className="field-error">{errorMessage(error)}</p>;
  return empty ? <EmptyState icon={ImageIcon} title="Rien ici pour l'instant" text={empty} /> : <Loading />;
}

export function Categories() {
  const { data: categories, error } = useCategoriesQuery();
  const [openId, setOpenId] = useState<number | null>(null);
  const router = useRouter();
  if (!categories) return <Wait error={error} />;
  const opened = categories.find((category) => category.id === openId);
  return (
    <>
      <CategoryGrid
        categories={categories}
        onPick={(category) => router.push(vitrineHref({ category: category.slug }))}
        action={(category) => (
          <>
            <WindowPencil label={category.name} onClick={() => setOpenId(category.id)} />
            {category.featured ? <span className="pointer-events-none absolute top-3 left-3 z-10 rounded-full bg-blue px-2.5 py-1 text-xs font-semibold text-white">En avant sur l&apos;accueil</span> : null}
          </>
        )}
      />
      <EditDialog open={Boolean(opened)} title={opened?.name ?? ""} onClose={() => setOpenId(null)}>
        {opened ? <CategoryEditor category={opened} /> : null}
      </EditDialog>
    </>
  );
}

export function Brands({ categoryId, category }: { categoryId: number; category: string }) {
  const { data, error } = useCatalogCategoryQuery(categoryId);
  const [upload, state] = useUploadBrandLogoMutation();
  if (!data) return <Wait error={error} />;
  if (data.brands.length === 0) return <Wait empty="Aucune marque. Ajoutez-en une avec « + Marque »." />;
  return (
    <>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
      <TileGrid>
        {data.brands.map((brand) => (
          <Tile
            key={brand.id}
            href={vitrineHref({ category, brand: brand.id })}
            name={brand.name}
            meta={plural(brand.seriesCount, "série")}
            image={hasLogo(brand.name, brand.logoUrl) ? <span className="brand-stage"><BrandLogo name={brand.name} url={brand.logoUrl} /></span> : <NoImage />}
            edit={<PhotoPencil label={brand.name} empty={!hasLogo(brand.name, brand.logoUrl)} onPick={(file) => upload({ id: brand.id, file })} />}
          />
        ))}
      </TileGrid>
    </>
  );
}

export function SeriesList({ category, brandId }: { category: string; brandId: number }) {
  const { data, error } = useCatalogBrandQuery(brandId);
  const [upload, state] = useUploadSeriesCoverMutation();
  if (!data) return <Wait error={error} />;
  if (data.series.length === 0) return <Wait empty="Aucune série. Ajoutez-en une avec « + Série »." />;
  return (
    <>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
      <TileGrid>
        {data.series.map((series) => (
          <Tile
            key={series.id}
            href={vitrineHref({ category, brand: brandId, series: series.id })}
            name={series.name}
            meta={plural(series.modelCount, "modèle")}
            image={series.coverUrl ? <ProductImage offline src={series.coverUrl} alt="" sizes="(min-width: 640px) 240px, 45vw" /> : <NoImage />}
            edit={<PhotoPencil label={series.name} empty={!series.coverUrl} onPick={(file) => upload({ id: series.id, file })} />}
          />
        ))}
      </TileGrid>
    </>
  );
}

// Les modèles d'une série : la case ouvre la fiche (ou la crée), la pastille change la photo de l'affiche.
export function Models({ seriesId, here }: { seriesId: number; here: string }) {
  const { data, error } = useCatalogSeriesQuery(seriesId);
  const [replace, state] = useReplaceMainImageMutation();
  const [setModels, setState] = useSetSeriesModelsMutation();
  if (!data) return <Wait error={error} />;
  const { series } = data;
  const failure = state.error ?? setState.error;
  const newHref = (model: { id: number; name: string }) =>
    `/admin/produits/nouveau?modele=${model.id}&categorie=${series.category.id}&marque=${series.brand.id}&nom=${encodeURIComponent(model.name)}`;
  return (
    <>
      <AddModel data={data} candidates={data.candidates} onAdd={(modelId) => setModels({ id: seriesId, modelIds: [...data.models.map((model) => model.id), modelId] })} />
      {failure ? <p className="field-error">{errorMessage(failure)}</p> : null}
      {data.models.length === 0 ? <Wait empty="Aucun modèle dans cette série. Ajoutez-en un avec « + Modèle »." /> : null}
      <TileGrid>
        {data.models.map(({ id, name, product }) => (
          <Tile
            key={id}
            href={product ? ficheHref(product.id, here) : newHref({ id, name })}
            name={name}
            meta={product ? undefined : <span className="font-semibold text-blue-ink">+ Ajouter au stock</span>}
            image={product?.image ? <DevicePhoto name={name} src={product.image} alt="" sizes="(min-width: 640px) 240px, 45vw" className="p-1" /> : <NoImage />}
            edit={product ? <PhotoPencil label={name} empty={!product.image} onPick={(file) => replace({ id: product.id, file })} /> : null}
          />
        ))}
      </TileGrid>
    </>
  );
}

// Des articles (accessoires, ou le résultat d'une recherche) : la case ouvre la fiche, la pastille change la photo.
export function Products({ products, here }: { products: AdminProductRow[]; here: string }) {
  const [replace, state] = useReplaceMainImageMutation();
  return (
    <>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
      <TileGrid>
        {products.map((product) => {
          const missing = product.missing ?? [];
          return (
            <Tile
              key={product.id}
              href={ficheHref(product.id, here)}
              name={product.name}
              meta={missing.length > 0 ? <span className="text-amber">Sans {missing.join(", ")}</span> : undefined}
              image={<DevicePhoto name={product.name} src={product.image} alt="" sizes="(min-width: 640px) 240px, 45vw" className="p-1" />}
              edit={<PhotoPencil label={product.name} empty={!product.image} onPick={(file) => replace({ id: product.id, file })} />}
            />
          );
        })}
      </TileGrid>
    </>
  );
}

// Les types d'une catégorie d'accessoires : une affiche chacun, comme les séries (23/12). Sans elle, la Boutique montre ses
// articles sur le socle.
export function Types({ categoryId, category }: { categoryId: number; category: Category }) {
  const { data, error } = useCatalogCategoryQuery(categoryId);
  // La Boutique ne montre que les types qui ont un article publié : les autres n'ont pas encore de photos.
  const { data: catalog } = useAccessoryCatalogQuery(category.slug);
  const [upload, state] = useUploadStagePhotoMutation();
  // Les articles sans type ne sont rangés nulle part : sans cette liste, on ne pourrait pas les ouvrir d'ici.
  const { data: all } = useAdminProductsQuery({ category: category.slug, sort: "name-asc", limit: 50, page: 1 });
  const orphans = all?.data.filter((product) => product.brandId === null) ?? [];
  if (!data) return <Wait error={error} />;
  const shop = new Map(catalog ? typeTiles(catalog).map((tile) => [tile.slug, tile.image]) : []);
  const photosOf = (id: number) => catalog?.types.find((type) => type.id === id)?.photos ?? [];
  return (
    <>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
      {data.brands.length === 0 ? <Wait empty="Aucun type. Ajoutez-en un avec « + Type »." /> : null}
      <TileGrid>
        {data.brands.map((type) => (
          <Tile
            key={type.id}
            href={vitrineHref({ category: category.slug, brand: type.id })}
            name={type.name}
            meta={plural(type.productCount, "article")}
            image={
              type.coverUrl ? (
                <ProductImage offline src={type.coverUrl} alt="" sizes="(min-width: 640px) 240px, 45vw" />
              ) : (
                <TypeArt photos={photosOf(type.id)} image={shop.get(type.slug) ?? null} sizes="240px" />
              )
            }
            edit={<PhotoPencil label={type.name} empty={!type.coverUrl} onPick={(file) => upload({ stage: `type-${type.id}`, slot: "cover", file })} />}
          />
        ))}
      </TileGrid>
      {orphans.length > 0 ? (
        <>
          <h3 className="pt-2 text-sm font-bold text-ink-muted uppercase">Sans type</h3>
          <Products products={orphans} here={vitrineHref({ category: category.slug })} />
        </>
      ) : null}
    </>
  );
}

// Un type : ses marques, puis ses articles sans marque. Une marque choisie : ses articles.
export function Makers({ category, categoryId, typeId, makerId, here }: { category: string; categoryId: number; typeId: number; makerId: number | null; here: string }) {
  const { data: makers = [] } = useMakersQuery();
  const { data, error } = useAdminProductsQuery({ brand: typeId, sort: "name-asc", limit: 50, page: 1 });
  const [upload, state] = useUploadMakerLogoMutation();
  if (!data) return <Wait error={error} />;
  const ofType = makers.filter((maker) => maker.typeId === typeId);
  const articles = data.data.filter((product) => (makerId ? product.maker?.id === makerId : !ofType.some((maker) => maker.id === product.maker?.id)));
  return (
    <>
      <Link href={`/admin/produits/nouveau?categorie=${categoryId}&marque=${typeId}${makerId ? `&fabricant=${makerId}` : ""}`} className="btn btn-primary btn-small">
        + Article en stock
      </Link>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
      {!makerId && ofType.length > 0 ? (
        <TileGrid>
          {ofType.map((maker) => (
            <Tile
              key={maker.id}
              href={vitrineHref({ category, brand: typeId, maker: maker.id })}
              name={maker.name}
              meta={plural(maker.productCount, "article")}
              image={hasLogo(maker.name, maker.logoUrl) ? <span className="brand-stage"><BrandLogo name={maker.name} url={maker.logoUrl} /></span> : <NoImage />}
              edit={<PhotoPencil label={maker.name} empty={!hasLogo(maker.name, maker.logoUrl)} onPick={(file) => upload({ id: maker.id, file })} />}
            />
          ))}
        </TileGrid>
      ) : null}
      {!makerId && ofType.length > 0 && articles.length > 0 ? <h3 className="pt-2 text-sm font-bold text-ink-muted uppercase">Sans marque</h3> : null}
      {articles.length > 0 ? <Products products={articles} here={here} /> : null}
      {articles.length === 0 && (makerId || ofType.length === 0) ? <Wait empty="Aucun article." /> : null}
    </>
  );
}
