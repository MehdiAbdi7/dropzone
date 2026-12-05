import { PackageIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import { CONDITION_LABELS } from "@/config/catalog";
import { warrantyLabel } from "@/config/warranty";
import { formatOptions, formatPrice } from "@/lib/format";
import type { OrderDetail } from "@/types/api";
import { linePrice, reportParts } from "./orderLines";

// Un article du suivi (05/12, demande de Mehdi) : sa photo, son nom et sa version à côté, puis sa fiche d'état en
// étiquettes sur toute la largeur.
export default function OrderLine({ item, total }: { item: OrderDetail["items"][number]; total: number }) {
  const price = linePrice(item, total);
  const facts = reportParts(item.conditionReport);
  const warranty = warrantyLabel(item.warrantyMonths);
  const version = [item.isGift ? "Offert" : CONDITION_LABELS[item.condition], formatOptions(item.options)];

  return (
    <div className="space-y-3 p-4 text-sm">
      <div className="flex items-center gap-3">
        <span className="checkout-thumb">{item.image ? <ProductImage src={item.image} alt="" sizes="64px" /> : <PackageIcon size={22} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">
            {item.quantity > 1 ? `${item.quantity} × ` : ""}
            {item.name}
          </p>
          <p className="text-ink-muted">{version.filter(Boolean).join(", ")}</p>
          {warranty ? <p className="font-semibold text-blue-ink">{warranty}</p> : null}
        </div>
        {price === null ? null : <p className="font-semibold whitespace-nowrap">{formatPrice(price)}</p>}
      </div>
      {facts.length ? (
        <ul aria-label={`État : ${item.name}`} className="flex flex-wrap gap-1.5">
          {facts.map((fact) => (
            <li key={fact} className="rounded-md border border-line bg-surface-2 px-2 py-1 text-xs">
              {fact}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
