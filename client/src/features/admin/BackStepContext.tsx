"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Breadcrumb, { type Crumb } from "@/features/shop/Breadcrumb";
import { parentFromTrail, type BackStep } from "./backButtonRules";

// Le bouton retour est dans la barre du haut, mais c'est la page qui sait quelle est son étape précédente (la marque d'une
// série dépend de ses données). Ce contexte les relie : la page « annonce » son étape, le bouton la lit.
type BackStepValue = { step: BackStep | null; announce: (step: BackStep | null) => void };

const BackStepContext = createContext<BackStepValue>({ step: null, announce: () => {} });

export function BackStepProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<BackStep | null>(null);
  // Une fonction passée telle quelle à un `setState` serait appelée comme mise à jour : on l'enveloppe.
  const [announce] = useState(() => (next: BackStep | null) => setStep(() => next));
  return <BackStepContext.Provider value={{ step, announce }}>{children}</BackStepContext.Provider>;
}

export function useBackStep() {
  return useContext(BackStepContext).step;
}

// Annonce l'étape précédente tant que la page est affichée, puis la retire (le retour du `useEffect`). `null` : rien à
// annoncer. Une action doit garder la même identité d'un rendu à l'autre (useCallback), sinon l'effet tournerait sans fin.
export function useAnnounceBackStep(step: BackStep | null) {
  const { announce } = useContext(BackStepContext);
  useEffect(() => {
    if (!step) return;
    announce(step);
    return () => announce(null);
  }, [step, announce]);
}

// Le fil d'Ariane du back-office : celui de la boutique, qui donne en plus son étape précédente au bouton retour. Une
// seule source : le bouton mène toujours là où le fil le montre.
export function AdminBreadcrumb({ items }: { items: Crumb[] }) {
  useAnnounceBackStep(parentFromTrail(items));
  return <Breadcrumb items={items} />;
}
