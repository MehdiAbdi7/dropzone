import PageSkeleton from "@/components/ui/PageSkeleton";

// Le compte d'un client connecté attend que l'API dise qui il est (compte/layout.tsx) : sans ce fichier, toucher
// « Compte » ne montrait rien jusqu'à la réponse. Placé ici, au-dessus de cette mise en page, il l'entoure aussi.
export default function Loading() {
  return <PageSkeleton />;
}
