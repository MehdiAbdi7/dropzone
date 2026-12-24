import type { ReactNode } from "react";
import { BATTERY_FILL, batteryTone } from "@/features/products/batteryTone";
import type { Variant } from "@/types/api";

const count = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

function Pill({ children }: { children: ReactNode }) {
  return <li className="flex items-center gap-1 whitespace-nowrap rounded-full border border-line bg-surface-2 px-1.25 py-0.5 text-[0.65625rem] font-semibold">{children}</li>;
}

// L'état d'une occasion en trois pastilles (23/12, demande de Mehdi) : défauts, pièces changées, batterie. Sur téléphone, le
// schéma et sa légende sont plus bas, sous la photo et les offres : le client voit ici, avant de commander, s'il y a quelque chose à lire.
// Les couleurs sont celles du schéma (jaune : défaut, bleu : pièce changée), vert quand il n'y a rien ; le texte le dit aussi.
export default function ConditionPills({ variant }: { variant: Pick<Variant, "defects" | "replacedParts" | "batteryHealth"> }) {
  const defects = variant.defects.length;
  const parts = variant.replacedParts.length;
  const battery = variant.batteryHealth;
  return (
    <ul aria-label="État de cet appareil" className="condition-pills flex flex-wrap gap-1 lg:hidden">
      {/* Une pièce changée : « Aucun défaut » à côté serait trompeur (24/12, remarque de Mehdi, comme sur les cartes). */}
      {defects > 0 || parts === 0 ? (
        <Pill>
          <span aria-hidden="true" className={`size-2 rounded-full ${defects > 0 ? "bg-gold" : "bg-green"}`} />
          {defects > 0 ? count(defects, "défaut", "défauts") : "Aucun défaut"}
        </Pill>
      ) : null}
      <Pill>
        <span aria-hidden="true" className={`size-2 rounded-xs ${parts > 0 ? "bg-blue" : "bg-green"}`} />
        {count(parts, "pièce changée", "pièces changées")}
      </Pill>
      {typeof battery === "number" ? (
        <Pill>
          {/* Une petite pile, remplie à hauteur de la santé de la batterie. */}
          <span aria-hidden="true" className="flex h-2.5 w-4 rounded-xs border border-ink-muted p-px">
            <span className={`rounded-[1px] ${BATTERY_FILL[batteryTone(battery)]}`} style={{ width: `${battery}%` }} />
          </span>
          <span className="sr-only">Batterie </span>
          {battery} %
        </Pill>
      ) : null}
    </ul>
  );
}
