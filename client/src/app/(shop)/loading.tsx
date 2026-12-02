import PageSkeleton from "@/components/ui/PageSkeleton";

// Affiché pendant que le serveur prépare une page de la boutique (streaming) : voir PageSkeleton.
export default function Loading() {
  return <PageSkeleton />;
}
