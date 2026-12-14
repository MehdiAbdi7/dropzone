"use client";

import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";
import { usageFrom } from "@/features/shop/usage";
import DeviceBrowser from "./DeviceBrowser";

// Le tri par usage vit dans l'adresse (`?usage=gaming`) : un lien copié l'ouvre, « précédent » le défait.
export default function DeviceBrowserFromAddress(props: Omit<ComponentProps<typeof DeviceBrowser>, "usage">) {
  return <DeviceBrowser {...props} usage={usageFrom(useSearchParams().get("usage"))} />;
}
