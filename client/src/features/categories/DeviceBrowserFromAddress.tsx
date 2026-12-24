"use client";

import { useSearchParams } from "next/navigation";
import { type ComponentProps, useEffect } from "react";
import { needFrom } from "@/features/shop/deviceSearch";
import { pageFrom } from "@/features/shop/results";
import { rememberBudget } from "@/features/shop/useBudget";
import DeviceBrowser from "./DeviceBrowser";

export default function DeviceBrowserFromAddress(props: Omit<ComponentProps<typeof DeviceBrowser>, "need" | "model" | "page">) {
  const address = useSearchParams();
  const need = needFrom(address);
  const { min = null, max = null } = need.budget ?? {};
  // Les fiches ouvertes d'ici connaîtront le budget. Une autre catégorie arrive sans filtre : elle l'efface (24/12, demande de Mehdi).
  useEffect(() => rememberBudget({ min, max }), [min, max]);
  return <DeviceBrowser {...props} need={need} model={address.get("modele")} page={pageFrom(address.get("page"))} />;
}
