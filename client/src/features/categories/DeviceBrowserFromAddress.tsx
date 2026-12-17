"use client";

import { useSearchParams } from "next/navigation";
import { type ComponentProps, useEffect } from "react";
import { budgetFrom } from "@/features/shop/budget";
import { usageFrom } from "@/features/shop/usage";
import { setBudget } from "@/features/shop/useBudget";
import DeviceBrowser from "./DeviceBrowser";

// Le tri par usage vit dans l'adresse (`?usage=gaming`) : un lien copié l'ouvre, « précédent » le défait.
export default function DeviceBrowserFromAddress(props: Omit<ComponentProps<typeof DeviceBrowser>, "usage">) {
  const search = useSearchParams();
  // Un lien copié avec un budget le reprend, à l'ouverture seulement : ensuite c'est la fenêtre qui décide.
  useEffect(() => {
    const shared = budgetFrom(new URLSearchParams(window.location.search));
    if (shared) setBudget(shared);
  }, []);
  return <DeviceBrowser {...props} usage={usageFrom(search.get("usage"))} />;
}
