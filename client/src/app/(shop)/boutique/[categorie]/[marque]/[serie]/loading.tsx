import PageSkeleton from "@/components/ui/PageSkeleton";

// L'affiche d'une série : la silhouette paraît dès le clic (voir PageSkeleton).
export default function Loading() {
  return <PageSkeleton variant="stage" />;
}
