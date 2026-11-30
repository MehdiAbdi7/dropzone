import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CONDITION_LABELS, DEVICE_KINDS } from "@/config/catalog";
import { ofColor } from "@/features/shop/colors";
import ProductFacts from "@/features/shop/ProductFacts";
import ProductHeader from "@/features/shop/ProductHeader";
import { ProductJourney } from "@/features/shop/ProductJourney";
import RefurbishedList from "@/features/shop/RefurbishedList";
import { modelSpecs } from "@/features/shop/specRows";
import SeriesOffers from "@/features/shop/SeriesOffers";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import { getPalette } from "@/lib/palette";
import { getProduct } from "@/lib/products";

export async function generateMetadata({ params }: PageProps<"/produits/[slug]/occasion">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  return { title: product ? `${product.name} d'occasion` : "Produit introuvable" };
}

// Les occasions (ordre inversé et « Affaire » renommé « Occasion » le 23/11) : on arrive ici depuis la carte
// « Occasion » de la page du modèle. Un appareil à couleurs passe d'abord par l'étape Couleur ; avec `?couleur=`, les
// occasions de cette couleur, une radiographie par appareil. Les anciennes adresses `/affaire` et `/reconditionne` y
// renvoient (next.config.ts).
export default async function UsedProductPage({ params, searchParams }: PageProps<"/produits/[slug]/occasion">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    notFound();
  }
  // L'API ne renvoie que les occasions encore en stock.
  const used = product.variants.filter((variant) => variant.condition === "refurbished");
  // Rien en stock : la carte « Occasion » est barrée ; une adresse tapée à la main revient à la page du modèle.
  if (!DEVICE_KINDS.includes(product.category.kind) || used.length === 0) {
    redirect(`/produits/${slug}`);
  }
  const palette = await getPalette();
  const search = await searchParams;
  // Un appareil à couleurs (29/11, Neuf / Occasion fusionné dans la visionneuse) : la page des couleurs, dans cet état. Les
  // liens de story (`couleur`, `variante`) suivent. Seul un modèle sans couleurs garde la fiche ci-dessous.
  if (product.colors.length > 0) {
    const query = new URLSearchParams({ etat: "occasion" });
    for (const key of ["couleur", "apercu", "variante"] as const) {
      const value = search[key];
      if (typeof value === "string") {
        query.set(key, value);
      }
    }
    redirect(`/produits/${slug}/couleurs?${query}`);
  }
  const ofThisColor = used;

  return (
    <ShopBackdrop contentMax={1200}>
      <div className="container-page py-8">
        <ProductHeader
          product={product}
          step={CONDITION_LABELS.refurbished}
          stepHref={`/produits/${slug}/occasion`}
          color={null}
          image={null}
          journey={<ProductJourney product={product} current="end" condition="refurbished" color={null} />}
        >
          <RefurbishedList variants={ofThisColor} kind={product.category.kind} palette={palette} specs={modelSpecs(product, false)} />
          {/* Les caractéristiques sont dans la carte de l'appareil : la description seule reste ici. */}
          <ProductFacts product={product} withFixedOptions={false} withSpecs={false} />
        </ProductHeader>
        <SeriesOffers product={product} />
      </div>
    </ShopBackdrop>
  );
}
