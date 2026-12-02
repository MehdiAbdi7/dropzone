"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { rememberAdminPage } from "./adminMemory";

// Ne rend rien : à chaque page du back-office, note son adresse complète (avec ?type=…&mois=…) comme la dernière de sa
// section, pour les liens de la navigation (voir adminMemory.ts). Dans son propre <Suspense> (layout) : useSearchParams.
export default function AdminMemoryTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    rememberAdminPage(pathname, search ? `${pathname}?${search}` : pathname);
  }, [pathname, search]);

  return null;
}
