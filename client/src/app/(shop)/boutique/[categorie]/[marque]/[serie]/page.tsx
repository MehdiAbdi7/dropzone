import { redirect } from "next/navigation";
import { seriesHref } from "@/features/shop/links";
import { accessoryRedirect } from "@/lib/legacyRedirect";
import { publicFetch } from "@/lib/publicFetch";
import type { Category } from "@/types/api";

// Aucune page préparée à la construction : chacune l'est à sa première visite, puis gardée (publicFetch.ts).
export function generateStaticParams() {
  return [];
}

// L'affiche d'une série n'existe plus (24/12, demande de Mehdi) : un ancien lien ouvre la page de la catégorie sur cette série. Dans une
// catégorie d'accessoires, l'adresse était celle d'un type et d'une marque.
export default async function OldSeriesPage({ params }: PageProps<"/boutique/[categorie]/[marque]/[serie]">) {
  const { categorie, marque, serie } = await params;
  const categories = await publicFetch<Category[]>("/categories");
  const accessory = categories?.find(({ slug }) => slug === categorie)?.kind === "accessory";
  redirect(accessory ? accessoryRedirect(categorie, marque, serie) : seriesHref(categorie, marque, serie));
}
