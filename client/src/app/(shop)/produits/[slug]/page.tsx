import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DEVICE_KINDS } from "@/config/catalog";
import { BudgetBar } from "@/features/shop/BudgetNote";
import ProductGrid from "@/features/products/ProductGrid";
import ChoicePoster from "@/features/shop/ChoicePoster";
import { conditionColumns } from "@/features/shop/choiceColumns";
import NewPickerFromAddress from "@/features/shop/NewPickerFromAddress";
import ProductFacts from "@/features/shop/ProductFacts";
import { modelSpecs } from "@/features/shop/specRows";
import ProductHeader from "@/features/shop/ProductHeader";
import { ProductJourney } from "@/features/shop/ProductJourney";
import SeriesOffers from "@/features/shop/SeriesOffers";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import { hasViewer } from "@/features/shop/variantViewerRules";
import { formatPrice } from "@/lib/format";
import { retiredProductRedirect } from "@/lib/legacyRedirect";
import { getPalette } from "@/lib/palette";
import { getProduct } from "@/lib/products";
import { publicFetch, publicFetchPage } from "@/lib/publicFetch";
import type { ProductCard } from "@/types/api";

// Aucune page préparée à la construction : chacune l'est à sa première visite, puis gardée (publicFetch.ts).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/produits/[slug]">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) {
    return { title: "Produit introuvable" };
  }
  const description = `${product.name} à partir de ${formatPrice(product.minPrice)}. ${product.description.slice(0, 120)}`;
  const photo = product.images[0]?.url;
  return {
    title: product.name,
    description,
    // ?couleur=… affiche la même fiche : les moteurs gardent une seule adresse.
    alternates: { canonical: `/produits/${product.slug}` },
    // openGraph remplace celui du layout en entier : siteName et locale sont repris ici.
    openGraph: {
      type: "website",
      locale: "fr_DZ",
      siteName: "DropZone (démo)",
      title: product.name,
      description,
      url: `/produits/${product.slug}`,
      ...(photo ? { images: [{ url: photo, alt: product.name }] } : {}),
    },
  };
}

// La page d'un produit. Appareil à couleurs : la page des couleurs, où Neuf scellé / Occasion est un choix rapide (29/11).
// Appareil sans couleurs : l'affiche de choix (05/11), Neuf scellé ou Occasion, avec la photo du modèle, au style de
// l'affiche de la série, avec les caractéristiques dessous. Accessoire (vendu neuf) : le choix des options et l'achat,
// directement.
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
  const isDevice = DEVICE_KINDS.includes(product.category.kind);

  // Sous un appareil : les accessoires compatibles avec son modèle. La palette : les lueurs
  // de l'affiche et les pastilles des couleurs d'un accessoire (NewPicker).
  const [relatedPage, palette] = await Promise.all([
    product.deviceModel
      ? publicFetchPage<ProductCard>(`/products?model=${product.deviceModel.slug}&limit=8`)
      : Promise.resolve(null),
    getPalette(),
  ]);
  const related = relatedPage?.data ?? [];
  const accessories = related.filter((item) => item.id !== product.id).slice(0, 4);

  const accessoriesSection =
    accessories.length > 0 ? (
      <section aria-labelledby="accessories" className="mt-14 space-y-4">
        <h2 id="accessories" className="text-2xl">
          Pour protéger votre {product.deviceModel?.name}
        </h2>
        <ProductGrid products={accessories} />
      </section>
    ) : null;

  if (!isDevice) {
    return (
      <div className="container-page py-8">
        <ProductHeader product={product}>
          <NewPickerFromAddress variants={product.variants} modelVariants={product.variants} kind={product.category.kind} palette={palette} specs={modelSpecs(product)} />
          {/* Les caractéristiques sont dans la fiche du produit choisi : la description et les modèles compatibles restent ici. */}
          <ProductFacts product={product} withSpecs={false} />
        </ProductHeader>
        {accessoriesSection}
      </div>
    );
  }

  // Un appareil à couleurs (29/11, demande de Mehdi) : plus d'étape Neuf / Occasion à part, le choix rapide est dans la
  // visionneuse de la page des couleurs. Un ancien lien `?couleur=Glacier` y montre cette couleur (proxy.ts).
  // Un PC ou une tablette y va toujours (05/12) : on y parcourt ses variantes.
  if (hasViewer(product)) {
    redirect(`/produits/${slug}/couleurs`);
  }
  return (
    <ShopBackdrop contentMax={1200}>
      <div className="container-page space-y-4 py-4">
        {/* Un modèle sans couleurs garde le choix de l'état (étape 5 du parcours d'achat). */}
        <ProductJourney product={product} current="condition" condition={null} color={null} />
        {DEVICE_KINDS.includes(product.category.kind) ? <BudgetBar prices={product.variants.filter((variant) => variant.stock > 0).map((variant) => variant.price)} /> : null}
        <ChoicePoster
          kicker="NEUF SCELLÉ OU OCCASION"
          title={product.name}
          columns={conditionColumns(product, null)}
          palette={palette}
        />
        <ProductFacts product={product} />
        <SeriesOffers product={product} />
        {accessoriesSection}
      </div>
    </ShopBackdrop>
  );
}
