"use client";

import { useParams } from "next/navigation";
import RedirectToRayon from "@/features/admin/rayons/RedirectToRayon";

// Ancienne page du Rangement : voir « RedirectToRayon ».
export default function CatalogCategoryPage() {
  return <RedirectToRayon level="category" id={Number(useParams<{ id: string }>().id)} />;
}
