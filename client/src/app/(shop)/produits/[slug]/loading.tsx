import PageSkeleton from "@/components/ui/PageSkeleton";

// La page d'un produit : la silhouette paraît dès le clic (voir PageSkeleton).
export default function Loading() {
  return <PageSkeleton variant="stage" />;
}
