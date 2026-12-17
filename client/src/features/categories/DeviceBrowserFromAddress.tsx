"use client";

import { useSearchParams } from "next/navigation";
import { type ComponentProps, useEffect } from "react";
import { budgetFrom, budgetSearch } from "@/features/shop/budget";
import { usageFrom } from "@/features/shop/usage";
import { budgetChosen, setBudget, storedBudget } from "@/features/shop/useBudget";
import DeviceBrowser from "./DeviceBrowser";

// Le tri par usage vit dans l'adresse (`?usage=gaming`) : un lien copié l'ouvre, « précédent » le défait.
export default function DeviceBrowserFromAddress(props: Omit<ComponentProps<typeof DeviceBrowser>, "usage">) {
  const search = useSearchParams();
  // Un lien copié avec un budget le reprend, si l'onglet n'en a pas encore réglé. Sinon le sien reste (il a pu le changer
  // plus loin, puis revenir en arrière) et l'adresse le suit.
  useEffect(() => {
    const shared = budgetFrom(new URLSearchParams(window.location.search));
    if (!budgetChosen()) {
      if (shared) setBudget(shared);
      return;
    }
    const address = budgetSearch(window.location.search.slice(1), storedBudget());
    window.history.replaceState(null, "", address ? `${window.location.pathname}?${address}` : window.location.pathname);
  }, []);
  return <DeviceBrowser {...props} usage={usageFrom(search.get("usage"))} />;
}
