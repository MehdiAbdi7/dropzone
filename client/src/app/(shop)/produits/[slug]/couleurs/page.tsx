import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ColorsFromAddress from "@/features/shop/ColorsFromAddress";
import SeriesOffers from "@/features/shop/SeriesOffers";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import { hasViewer, usesVariantViewer } from "@/features/shop/variantViewerRules";
import { getPalette } from "@/lib/palette";
import { getProduct } from "@/lib/products";

// Aucune page préparée à la construction : chacune l'est à sa première visite, puis gardée (publicFetch.ts).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/produits/[slug]/couleurs">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) {
    return { title: "Produit introuvable" };
  }
  return { title: `${product.name}, ${usesVariantViewer(product.category.kind) ? "neuf et occasion" : "toutes les couleurs"}` };
}

// La visionneuse d'un appareil. Un PC ou une tablette (05/12) : on y parcourt ses variantes. Un autre appareil à couleurs (29/11, demande de Mehdi : l'étape Neuf / Occasion est fusionnée ici). La visionneuse
// montre toutes les couleurs avec, en haut, un choix rapide Neuf scellé / Occasion : au clic, la disponibilité de chaque
// couleur suit l'état choisi. On y arrive de la page du modèle et des pastilles de couleur de l'affiche de la série
// (`?apercu=` : la couleur à montrer ; `?etat=` : l'état ; `?couleur=` : les offres de cette couleur). Un accessoire, ou
// un modèle sans couleurs, n'a pas cette page : retour à la page du produit (qui garde le choix Neuf / Occasion).
export default async function ColorsPage({ params }: PageProps<"/produits/[slug]/couleurs">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    notFound();
  }
  if (!hasViewer(product)) {
    redirect(`/produits/${slug}`);
  }
  const palette = await getPalette();
  return (
    <ShopBackdrop contentMax={1200}>
      <div className="container-page space-y-4 py-4">
        <ColorsFromAddress product={product} palette={palette} />
        {/* Tout en bas : les autres modèles de la série, avec leurs prix. */}
        <SeriesOffers product={product} />
      </div>
    </ShopBackdrop>
  );
}
