import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DEVICE_KINDS } from "@/config/catalog";
import ProductGrid from "@/features/products/ProductGrid";
import { modelHref } from "@/features/shop/links";
import NewPickerFromAddress from "@/features/shop/NewPickerFromAddress";
import ProductFacts from "@/features/shop/ProductFacts";
import ProductHeader from "@/features/shop/ProductHeader";
import { modelSpecs } from "@/features/shop/specRows";
import { retiredProductRedirect } from "@/lib/legacyRedirect";
import { getPalette } from "@/lib/palette";
import { getProduct, productMetadata } from "@/lib/products";
import { publicFetch, publicFetchPage } from "@/lib/publicFetch";
import type { ProductCard } from "@/types/api";

// Aucune page préparée à la construction : chacune l'est à sa première visite, puis gardée (publicFetch.ts).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/produits/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return productMetadata(await getProduct(slug), `/produits/${slug}`);
}

// La fiche d'un accessoire : le choix des options et l'achat, directement. Un appareil n'a pas de page ici (24/12, demande de Mehdi) :
// son ancienne adresse ouvre la page de sa catégorie sur lui, ou sa visionneuse s'il n'y est pas parce qu'il est épuisé.
export default async function ProductPage({ params }: PageProps<"/produits/[slug]">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    // Un ancien verre ou une ancienne coque, remplacés le 12/11 : la page de son type. On vérifie
    // d'abord que l'API répond (une fiche introuvable n'est pas une API arrêtée).
    const apiAnswers = (await publicFetch<unknown[]>("/categories")) !== null;
    const retired = retiredProductRedirect(slug, apiAnswers);
    if (retired) {
      redirect(retired);
    }
    if (!apiAnswers) {
      return (
        <div className="container-page py-8">
          <p role="alert" className="card p-6">
            La boutique ne répond pas pour le moment. Rechargez la page dans quelques secondes.
          </p>
        </div>
      );
    }
    notFound();
  }
  if (DEVICE_KINDS.includes(product.category.kind)) {
    redirect(product.variants.some(({ stock }) => stock > 0) ? modelHref(product.category.slug, slug) : `/produits/${slug}/couleurs`);
  }

  // Les autres accessoires du même modèle. La palette : les pastilles des couleurs (NewPicker).
  const [relatedPage, palette] = await Promise.all([
    product.deviceModel
      ? publicFetchPage<ProductCard>(`/products?model=${product.deviceModel.slug}&limit=8`)
      : Promise.resolve(null),
    getPalette(),
  ]);
  const accessories = (relatedPage?.data ?? []).filter((item) => item.id !== product.id).slice(0, 4);

  return (
    <div className="container-page py-8">
      <ProductHeader product={product}>
        <NewPickerFromAddress variants={product.variants} modelVariants={product.variants} kind={product.category.kind} palette={palette} specs={modelSpecs(product)} />
        {/* Les caractéristiques sont dans la fiche du produit choisi : la description et les modèles compatibles restent ici. */}
        <ProductFacts product={product} withSpecs={false} />
      </ProductHeader>
      {accessories.length > 0 ? (
        <section aria-labelledby="accessories" className="mt-14 space-y-4">
          <h2 id="accessories" className="text-2xl">
            Pour protéger votre {product.deviceModel?.name}
          </h2>
          <ProductGrid products={accessories} />
        </section>
      ) : null}
    </div>
  );
}
