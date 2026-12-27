import { AlertIcon, CheckIcon, DocumentIcon, LockIcon, PackageIcon, ShieldIcon, TagIcon, WrenchIcon, ZapIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import { CONDITION_LABELS } from "@/config/catalog";
import { warrantyLabel } from "@/config/warranty";
import { formatOptions, formatPrice } from "@/lib/format";
import type { OrderDetail } from "@/types/api";
import { linePrice, reportRows } from "./orderLines";

// L'icône et la couleur de chaque case de la fiche.
const FACT_LOOK: Record<string, { icon: typeof PackageIcon; color: string }> = {
  Note: { icon: TagIcon, color: "text-amber" },
  Batterie: { icon: ZapIcon, color: "text-green" },
  Remplacé: { icon: WrenchIcon, color: "text-blue-ink" },
  Défauts: { icon: AlertIcon, color: "text-amber" },
  Limitations: { icon: LockIcon, color: "text-red" },
  Boîte: { icon: PackageIcon, color: "text-teal" },
  Détails: { icon: DocumentIcon, color: "text-blue-ink" },
};

// Un article du suivi (05/12, demande de Mehdi) : sa photo, son nom et sa version à côté, puis sa fiche d'état en
// cases rangées (27/12).
export default function OrderLine({ item, total }: { item: OrderDetail["items"][number]; total: number }) {
  const price = linePrice(item, total);
  const rows = reportRows(item.conditionReport);
  // La référence de la ligne est celle de l'appareil attribué ; celle écrite dans la fiche figée est celle de la variante.
  const facts = rows.filter((row) => row.label !== "Réf.");
  const warranty = warrantyLabel(item.warrantyMonths);
  const version = [item.isGift ? "Offert" : CONDITION_LABELS[item.condition], formatOptions(item.options)];

  return (
    <div className="space-y-3 p-4 text-sm">
      <div className="flex items-center gap-3">
        <span className="checkout-thumb !size-20">{item.image ? <ProductImage src={item.image} alt="" sizes="64px" /> : <PackageIcon size={22} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">
            {item.quantity > 1 ? `${item.quantity} × ` : ""}
            {item.name}
          </p>
          <p className="text-ink-muted">{version.filter(Boolean).join(", ")}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {warranty ? (
              <span className="flex items-center gap-1.5 font-semibold text-blue-ink">
                <ShieldIcon size={16} />
                {warranty}
              </span>
            ) : null}
            <span className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-muted">Réf. {item.reference}</span>
          </p>
        </div>
        {price === null ? null : <p className="font-semibold whitespace-nowrap">{formatPrice(price)}</p>}
      </div>
      {facts.length ? (
        <dl aria-label={`État : ${item.name}`} className="flex flex-wrap gap-1.5">
          {facts.map((fact) => {
            const { icon: Icon, color } = FACT_LOOK[fact.label] ?? { icon: CheckIcon, color: "text-blue-ink" };
            return (
              <div key={fact.label} className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg bg-surface-2 px-3 py-2 ${fact.value.length > 16 ? "basis-full" : "basis-32"}`}>
                <span aria-hidden="true" className={`shrink-0 ${color}`}>
                  <Icon size={18} />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs text-ink-muted">{fact.label}</dt>
                  <dd className="font-semibold break-words">{fact.value}</dd>
                </div>
              </div>
            );
          })}
        </dl>
      ) : null}
    </div>
  );
}
