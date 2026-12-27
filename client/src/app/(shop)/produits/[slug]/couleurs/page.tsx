import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DEVICE_KINDS } from "@/config/catalog";
import ChoiceHelp from "@/features/shop/ChoiceHelp";
import ColorsFromAddress from "@/features/shop/ColorsFromAddress";
import SeriesOffers from "@/features/shop/SeriesOffers";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import { getPalette } from "@/lib/palette";
import { getProduct, productMetadata } from "@/lib/products";
import { publicFetch } from "@/lib/publicFetch";
import type { Category } from "@/types/api";

// Aucune page préparée à la construction : chacune l'est à sa première visite, puis gardée (publicFetch.ts).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/produits/[slug]/couleurs">): Promise<Metadata> {
  const { slug } = await params;
  return productMetadata(await getProduct(slug), `/produits/${slug}/couleurs`);
}

// La fiche d'un appareil, la dernière page de la Boutique : sa visionneuse, dans l'état et la couleur de l'adresse (`?etat=`,
// `?couleur=`), sinon sur ce qu'on a en stock. Un PC ou une tablette (05/12) : on y parcourt ses variantes. Un accessoire a sa propre
// fiche.
export default async function ColorsPage({ params }: PageProps<"/produits/[slug]/couleurs">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    notFound();
  }
  if (!DEVICE_KINDS.includes(product.category.kind)) {
    redirect(`/produits/${slug}`);
  }
  const [palette, categories] = await Promise.all([getPalette(), publicFetch<Category[]>("/categories")]);
  const shelf = categories?.find((item) => item.slug === product.category.slug);
  return (
    <ShopBackdrop contentMax={1200} top>
      <div className="container-page space-y-4 py-4">
        <ColorsFromAddress product={product} palette={palette} />
        {/* Tout en bas : d'autres appareils proches, avec leurs prix. */}
        {shelf ? <SeriesOffers product={product} shelf={shelf} /> : null}
        {/* Puis le bandeau d'aide de la page du rayon (24/12, demande de Mehdi : un gros vide sous la fiche). */}
        {shelf ? (
          <div className="choice-help-narrow">
            <ChoiceHelp category={shelf} />
          </div>
        ) : null}
      </div>
    </ShopBackdrop>
  );
}
