import Image from "next/image";
import type { ReactNode } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { findLibraryLogo } from "@/config/brandLogos";
import { filtersHref } from "@/features/accessories/filters";
import type { ProductDetail } from "@/types/api";
import Breadcrumb, { type Crumb } from "./Breadcrumb";

// Boutique › Accessoires › Chargeurs › Anker › Chargeur 45 W : le type et la marque ouvrent la page des accessoires, filtrée dessus.
function crumbsOf({ category, brand, maker, name }: ProductDetail): Crumb[] {
  return [
    { label: "Boutique", href: "/boutique" },
    { label: category.name, href: `/boutique/${category.slug}` },
    ...(brand ? [{ label: brand.name, href: filtersHref(category.slug, { type: brand.slug }) }] : []),
    ...(brand && maker ? [{ label: maker.name, href: filtersHref(category.slug, { type: brand.slug, maker: maker.slug }) }] : []),
    { label: name },
  ];
}

// La fiche d'un accessoire : le fil d'Ariane, la photo à gauche, le nom et l'achat (`children`) à droite. Un appareil a la visionneuse.
export default function ProductHeader({ product, children }: { product: ProductDetail; children: ReactNode }) {
  const brandLogo = findLibraryLogo(product.brand?.name ?? "");

  return (
    <div className="space-y-5">
      <Breadcrumb items={crumbsOf(product)} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-8">
        <div className="mx-auto w-full max-w-sm lg:sticky lg:top-24 lg:max-w-none">
          <div className="card product-stage relative aspect-square overflow-hidden rounded-3xl lg:aspect-[1/0.92]">
            <div aria-hidden="true" className="product-stage-glow" />
            <div className="absolute left-4 top-4 z-20 grid size-11 place-items-center rounded-full border border-line bg-surface/80 p-2.5  sm:left-5 sm:top-5 sm:size-12">
              <Image
                src={brandLogo ?? "/brands/unknown.svg"}
                alt={product.brand?.name ?? "Marque inconnue"}
                fill
                sizes="48px"
                className="object-contain p-2.5 brightness-0 opacity-75 dark:invert"
              />
            </div>
            <div className="product-stage-image absolute inset-[14%] z-10 sm:inset-[16%]">
              <ProductImage
                src={product.images[0]?.url ?? null}
                alt={product.name}
                sizes="(min-width: 1024px) 560px, (min-width: 640px) 384px, 100vw"
                priority
              />
            </div>
          </div>
        </div>
        <div className="min-w-0 space-y-5 lg:pt-2">
          <header className="space-y-3 border-b border-line pb-5">
            {product.deviceModel || product.brand ? (
              <p className="text-xs font-bold tracking-[0.16em] text-blue-ink uppercase">
                {product.deviceModel?.brand ?? product.brand?.name}
              </p>
            ) : null}
            <h1 className="text-3xl leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">
              {product.name}
            </h1>
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}
