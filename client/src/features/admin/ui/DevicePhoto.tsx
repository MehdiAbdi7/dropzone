import type { ComponentProps } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { useModelsQuery } from "@/features/admin/api/catalogApi";
import { stagePhoto } from "@/features/home/stageLayout";
import { modelSize } from "./modelSize";

// La taille d'un appareil à côté des autres, par le nom de son modèle (30/12) : la même règle que la Boutique.
export function useRealSize(name: string | undefined): number {
  const { data: models } = useModelsQuery();
  return modelSize(models, name);
}

// La photo d'un appareil au back-office (30/12, demande de Mehdi), comme sur le site : sans le vide autour du détourage, et à sa
// vraie taille (un Pro Max plus grand qu'un Pro). `name` : le nom de sa fiche ou de son modèle ; un accessoire prend toute la place.
export default function DevicePhoto({ name, src, className = "p-2", ...props }: { name?: string } & Omit<ComponentProps<typeof ProductImage>, "size" | "offline">) {
  const size = useRealSize(name);
  return <ProductImage {...props} className={className} offline src={src && stagePhoto(src)} size={size} />;
}
