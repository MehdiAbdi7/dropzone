"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useBrandsQuery, useCatalogSeriesQuery, useCategoriesQuery } from "@/features/admin/api/catalogApi";
import { ALL, selectionHref } from "./selection";

// Les anciennes pages du Rangement (avant le 20/12) : un favori, un vieux lien ou un écran gardé hors ligne arrive ici
// et part vers la page « Produits », au bon rayon. `brand` : une marque d'appareils ou un type d'accessoires.
export default function RedirectToRayon({ level = "all", id = 0 }: { level?: "all" | "category" | "brand" | "series"; id?: number }) {
  const router = useRouter();
  const categories = useCategoriesQuery(undefined, { skip: level !== "category" && level !== "brand" });
  const brands = useBrandsQuery(undefined, { skip: level !== "brand" });
  const series = useCatalogSeriesQuery(id, { skip: level !== "series" });

  const brand = brands.data?.find((item) => item.id === id);
  const category = categories.data?.find((item) => item.id === (level === "brand" ? brand?.categoryId : id));
  let href: string | null = null;
  if (level === "all" || categories.error || brands.error || series.error) href = selectionHref(ALL);
  else if (level === "series" && series.data) {
    const found = series.data.series;
    href = selectionHref({ ...ALL, category: found.category.slug, brand: found.brand.id, series: found.id });
  } else if (categories.data && (level === "category" || brands.data)) {
    href = selectionHref({ ...ALL, category: category?.slug ?? "", brand: category && brand ? brand.id : null });
  }

  useEffect(() => {
    if (href) router.replace(href);
  }, [href, router]);
  return <p className="text-ink-muted">Ouverture des produits…</p>;
}
