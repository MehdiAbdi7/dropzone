import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CONDITION_LABELS, DEVICE_KINDS } from "@/config/catalog";
import { BudgetBar } from "@/features/shop/BudgetNote";
import NewPicker from "@/features/shop/NewPicker";
import ProductFacts from "@/features/shop/ProductFacts";
import { modelSpecs } from "@/features/shop/specRows";
import ProductHeader from "@/features/shop/ProductHeader";
import { ProductJourney } from "@/features/shop/ProductJourney";
import SeriesOffers from "@/features/shop/SeriesOffers";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import { hasViewer } from "@/features/shop/variantViewerRules";
import { getPalette } from "@/lib/palette";
import { getProduct } from "@/lib/products";

// Aucune page préparée à la construction : chacune l'est à sa première visite, puis gardée (publicFetch.ts).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/produits/[slug]/neuf">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  return { title: product ? `${product.name} neuf scellé` : "Produit introuvable" };
}

// Le neuf scellé (ordre inversé le 23/11) : on arrive ici depuis la carte « Neuf scellé » de la page du modèle. Un
// appareil à couleurs passe d'abord par l'étape Couleur ; avec `?couleur=`, les neufs de cette couleur et le stockage.
export default async function NewProductPage({ params }: PageProps<"/produits/[slug]/neuf">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    notFound();
  }
  const fresh = product.variants.filter((variant) => variant.condition === "new");
  // Un accessoire s'achète sur sa fiche ; sans neuf en stock, la carte « Neuf » est barrée : une adresse tapée à la
  // main revient à la page du modèle.
  if (!DEVICE_KINDS.includes(product.category.kind) || !fresh.some((variant) => variant.stock > 0)) {
    redirect(`/produits/${slug}`);
  }
  const palette = await getPalette();
  // Un appareil à couleurs (29/11, Neuf / Occasion fusionné dans la visionneuse) : la page des couleurs, dans cet état. Les
  // liens de story (`couleur`, `variante`) sont aiguillés avant la page (proxy.ts). Seul un modèle sans couleurs garde la fiche ci-dessous.
  // De même un PC ou une tablette (05/12).
  if (hasViewer(product)) {
    redirect(`/produits/${slug}/couleurs?etat=neuf`);
  }
  const ofThisColor = fresh;

  return (
    <ShopBackdrop contentMax={1200}>
      <div className="container-page py-8">
        <ProductHeader
          product={product}
          step={CONDITION_LABELS.new}
          stepHref={`/produits/${slug}/neuf`}
          color={null}
          image={null}
          journey={<ProductJourney product={product} current="end" condition="new" color={null} />}
        >
          {DEVICE_KINDS.includes(product.category.kind) ? <BudgetBar prices={ofThisColor.filter((variant) => variant.stock > 0).map((variant) => variant.price)} /> : null}
          <NewPicker variants={ofThisColor} modelVariants={product.variants} kind={product.category.kind} palette={palette} colorChosen={false} specs={modelSpecs(product)} />
          {/* Les caractéristiques sont dans la fiche du neuf choisi : la description seule reste ici. */}
          <ProductFacts product={product} withSpecs={false} />
        </ProductHeader>
        <SeriesOffers product={product} />
      </div>
    </ShopBackdrop>
  );
}
