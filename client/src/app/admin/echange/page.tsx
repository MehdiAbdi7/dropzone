"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// L'échange est devenu un mode du Comptoir (10/12). L'ancienne adresse (favori, application installée) y mène, avec
// une redirection côté navigateur : elle marche aussi sans réseau.
export default function ExchangeRedirect() {
  const router = useRouter();
  useEffect(() => router.replace("/admin/vente?mode=exchange"), [router]);
  return null;
}
