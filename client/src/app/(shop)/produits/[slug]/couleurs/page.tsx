import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DEVICE_KINDS } from "@/config/catalog";
import ColorsExplorer from "@/features/shop/ColorsExplorer";
import { ProductJourney } from "@/features/shop/ProductJourney";
import SeriesOffers from "@/features/shop/SeriesOffers";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import { getPalette } from "@/lib/palette";
import { getProduct } from "@/lib/products";

export async function generateMetadata({ params }: PageProps<"/produits/[slug]/couleurs">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  return { title: product ? `${product.name}, toutes les couleurs` : "Produit introuvable" };
}

// La page d'un appareil à couleurs (29/11, demande de Mehdi : l'étape Neuf / Occasion est fusionnée ici). La visionneuse
// montre toutes les couleurs avec, en haut, un choix rapide Neuf scellé / Occasion : au clic, la disponibilité de chaque
// couleur suit l'état choisi. On y arrive de la page du modèle et des pastilles de couleur de l'affiche de la série
// (`?apercu=` : la couleur à montrer ; `?etat=` : l'état ; `?couleur=` : les offres de cette couleur). Un accessoire, ou
// un modèle sans couleurs, n'a pas cette page : retour à la page du produit (qui garde le choix Neuf / Occasion).
export default async function ColorsPage({ params, searchParams }: PageProps<"/produits/[slug]/couleurs">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    notFound();
  }
  if (!DEVICE_KINDS.includes(product.category.kind) || product.colors.length === 0) {
    redirect(`/produits/${slug}`);
  }
  const palette = await getPalette();
  const search = await searchParams;
  return (
    <ShopBackdrop contentMax={1200}>
      <div className="container-page space-y-4 py-4">
        {/* Étape « Couleur et offres » du parcours : Neuf / Occasion se choisit dans la visionneuse (29/11). */}
        <ProductJourney product={product} current="color" condition={null} color={null} />
        <ColorsExplorer
          product={product}
          palette={palette}
          params={{ preview: search.apercu, couleur: search.couleur, etat: search.etat, variante: search.variante }}
        />
        {/* Tout en bas : les autres modèles de la série, avec leurs prix. */}
        <SeriesOffers product={product} />
      </div>
    </ShopBackdrop>
  );
}
