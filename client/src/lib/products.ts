import type { Metadata } from "next";
import { formatPrice } from "@/lib/format";
import { publicFetch } from "@/lib/publicFetch";
import type { ProductDetail } from "@/types/api";

// La fiche d'un produit, partagée par ses pages et leurs generateMetadata : Next déduplique le même appel dans un rendu.
// `colors` vaut [] si l'API n'est pas encore à jour (front déployé avant l'API) : la page
// saute alors l'étape Couleur, comme avant, au lieu de planter.
export async function getProduct(slug: string): Promise<ProductDetail | null> {
  const product = await publicFetch<ProductDetail>(`/products/${encodeURIComponent(slug)}`);
  return product ? { ...product, colors: product.colors ?? [], posterColor: product.posterColor ?? null } : null;
}

// Le titre, le texte et la photo d'un lien partagé. `path` : l'adresse que les moteurs gardent, sans la couleur ni l'état.
export function productMetadata(product: ProductDetail | null, path: string): Metadata {
  if (!product) {
    return { title: "Produit introuvable" };
  }
  const description = `${product.name} à partir de ${formatPrice(product.minPrice)}. ${product.description.slice(0, 120)}`;
  const photo = product.images[0]?.url;
  return {
    title: product.name,
    description,
    alternates: { canonical: path },
    // openGraph remplace celui du layout en entier : siteName et locale sont repris ici.
    openGraph: {
      type: "website",
      locale: "fr_DZ",
      siteName: "DropZone (démo)",
      title: product.name,
      description,
      url: path,
      ...(photo ? { images: [{ url: photo, alt: product.name }] } : {}),
    },
  };
}
