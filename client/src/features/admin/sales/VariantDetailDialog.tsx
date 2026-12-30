"use client";

import ConditionBadge from "@/features/admin/ui/ConditionBadge";
import { useIsOwner } from "@/features/admin/AdminRoleContext";
import DevicePhoto from "@/features/admin/ui/DevicePhoto";
import { Cost } from "@/features/admin/costs/CostGuard";
import EditDialog from "@/features/admin/products/EditDialog";
import type { VariantHit } from "./ticket";
import { variantDetailRows } from "./variantDetail";

// La fiche d'un appareil, dans une fenêtre (18/11) : le vendeur répond au client qui demande « il a quoi ? »
// sans quitter la vente. Ouverte quand `hit` existe, fermée quand il est nul. Elle peut s'ouvrir depuis la
// fenêtre de recherche de produit : Échap ou « Terminé » ne ferment alors que celle-ci.
export default function VariantDetailDialog({ hit, onClose }: { hit: VariantHit | null; onClose: () => void }) {
  const owner = useIsOwner();
  return (
    <EditDialog open={hit !== null} title={hit?.productName ?? "Détail"} sub={hit ? <ConditionBadge condition={hit.condition} /> : undefined} size="sm" onClose={onClose}>
      {hit ? (
        <div className="space-y-4">
          <div className="stage-photo h-56 w-full">
            <DevicePhoto name={hit.productName} src={hit.image} alt="" sizes="(min-width: 640px) 28rem, 90vw" className="p-4" />
          </div>
          <dl className="facts">
            {/* Par le nom de la ligne : sans droit, le prix d'achat n'arrive pas, et « non renseigné » serait faux. */}
            {variantDetailRows(hit).filter((row) => owner || row.label !== "Prix d'achat").map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                {/* Le prix d'achat est caché derrière le code (27/11) : le client regarde cette fenêtre avec le vendeur. */}
                <dd>{row.secret ? <Cost>{row.value}</Cost> : row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </EditDialog>
  );
}
