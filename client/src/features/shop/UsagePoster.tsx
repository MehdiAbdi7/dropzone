"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { Palette } from "@/config/colors";
import type { SeriesPoster as Poster } from "@/types/api";
import { BudgetBar } from "./BudgetNote";
import SeriesPoster from "./SeriesPoster";
import { matchesUsage, usageFrom, usageLabel } from "./usage";
import { useBudget } from "./useBudget";

// L'affiche d'une série ouverte depuis le tri par usage : seuls les modèles de cet usage, avec un lien pour les revoir
// tous. Sans usage dans l'adresse (ou si aucun modèle ne correspond), l'affiche entière.
export default function UsagePoster({ poster, palette }: { poster: Poster; palette: Palette }) {
  const pathname = usePathname();
  const usage = usageFrom(useSearchParams().get("usage"));
  const budget = useBudget();
  const models = poster.models.filter((model) => matchesUsage(model.usage, usage));
  const filtered = usage !== null && models.length > 0 && models.length < poster.models.length;
  return (
    <>
      {filtered ? (
        <p className="text-center text-sm">
          Seulement les PC « {usageLabel(usage)} ».{" "}
          <Link href={pathname} replace className="font-semibold text-blue-ink underline">
            Voir toute la série
          </Link>
        </p>
      ) : null}
      <BudgetBar prices={models.flatMap((model) => [...(model.newPrices ?? []), ...(model.dealPrices ?? [])])} />
      <SeriesPoster budget={budget} poster={filtered ? { ...poster, models } : poster} palette={palette} />
    </>
  );
}
