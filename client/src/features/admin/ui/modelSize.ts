import type { DeviceModel } from "@/features/admin/api/catalogApi";
import { realSize } from "@/features/shop/realSize";

type Sized = Pick<DeviceModel, "brand" | "name" | "kind" | "screen">;

// Une fiche s'appelle comme son modèle, avec ou sans la marque devant (« Honor Magic4 Lite »). Introuvable : toute la place.
export function modelSize(models: Sized[] | undefined, name: string | undefined): number {
  const wanted = name?.toLowerCase();
  const model = models?.find((one) => one.name.toLowerCase() === wanted || `${one.brand} ${one.name}`.toLowerCase() === wanted);
  return model ? realSize({ name: model.name, specs: model.screen ? [["Écran", model.screen]] : [] }, model.kind) : 1;
}
