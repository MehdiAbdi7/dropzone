"use client";

import { useParams } from "next/navigation";
import RedirectToRayon from "@/features/admin/rayons/RedirectToRayon";

// Ancienne page du Rangement : voir « RedirectToRayon ».
export default function CatalogAccessoryTypePage() {
  return <RedirectToRayon level="brand" id={Number(useParams<{ id: string }>().id)} />;
}
