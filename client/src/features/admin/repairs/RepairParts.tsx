"use client";

import { useState, type ReactNode } from "react";
import { PencilIcon, TrashIcon } from "@/components/ui/icons";
import { Cost } from "@/features/admin/costs/CostGuard";
import QuantityStepper from "@/features/cart/QuantityStepper";
import PartPicker, { StockText } from "@/features/admin/parts/PartPicker";
import {
  useAddRepairPartMutation,
  useRemoveRepairPartMutation,
  useUpdateRepairPartMutation,
  type RepairDetail,
  type RepairLine,
} from "@/features/admin/api/repairsApi";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { errorMessage } from "@/lib/errors";
import { repairCapabilities } from "./repairsView";
import { formatPrice } from "@/lib/format";

// Les pièces d'une fiche : chaque ligne garde le nom et les prix de la pièce AU MOMENT où elle a été ajoutée. Une
// pièce « sortie du stock » est déjà retirée du stock (la fiche est passée « En réparation »). Les lignes ne
// changent plus quand l'appareil est prêt, à rendre ou rendu. `readOnly` : l'onglet Détails, qui les montre sans les changer.
export default function RepairParts({ repair, readOnly = false }: { repair: RepairDetail; readOnly?: boolean }) {
  const caps = repairCapabilities(useAdminRole());
  const editable = !readOnly && (repair.status === "received" || repair.status === "quote" || repair.status === "in_repair");
  const [update, updating] = useUpdateRepairPartMutation();
  const [remove, removing] = useRemoveRepairPartMutation();
  const error = updating.error ?? removing.error;

  return (
    <section className="space-y-3" aria-label="Pièces de la réparation">
      <h3 className="text-base">Pièces</h3>
      {repair.parts.length === 0 ? <p className="text-sm text-ink-muted">Aucune pièce pour l&apos;instant.</p> : null}
      <ul className="divide-y divide-line empty:hidden">
        {repair.parts.map((line) => (
          <Line
            key={line.id}
            line={line}
            editable={editable}
            priceText={
              caps.seesClientMoney && caps.seesPartCost ? (
                <>
                  Achat <Cost>{formatPrice(line.unitCost)}</Cost> · Vente {formatPrice(line.unitPrice)} l&apos;unité
                </>
              ) : caps.seesClientMoney ? (
                `${formatPrice(line.unitPrice)} l'unité`
              ) : caps.seesPartCost ? (
                <>
                  Achat : <Cost>{formatPrice(line.unitCost)}</Cost> l&apos;unité
                </>
              ) : (
                ""
              )
            }
            busy={updating.isLoading || removing.isLoading}
            onQuantity={(quantity) => update({ id: repair.id, lineId: line.id, quantity })}
            onPrice={caps.seesClientMoney ? (unitPrice) => update({ id: repair.id, lineId: line.id, unitPrice }) : undefined}
            onRemove={() => remove({ id: repair.id, lineId: line.id })}
          />
        ))}
      </ul>
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
      {editable ? <AddPart repair={repair} /> : null}
    </section>
  );
}

function Line({
  line,
  editable,
  priceText,
  busy,
  onQuantity,
  onPrice,
  onRemove,
}: {
  line: RepairLine;
  editable: boolean;
  priceText: ReactNode;
  busy: boolean;
  onQuantity: (quantity: number) => void;
  // Absent : le compte ne voit pas l'argent du client, donc ne change pas le prix.
  onPrice?: (unitPrice: number) => void;
  onRemove: () => void;
}) {
  // Le prix en cours de saisie ; `null` : le champ est fermé.
  const [price, setPrice] = useState<string | null>(null);

  function savePrice() {
    if (price) onPrice?.(Number(price));
    setPrice(null);
  }

  return (
    <li className="space-y-2 py-2.5 first:pt-0">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-sm font-semibold">
          {line.name}
          <span className="block text-xs font-normal text-ink-muted">
            {priceText}
            {priceText && line.consumed ? " · " : ""}
            {line.consumed ? "sortie du stock" : ""}
          </span>
        </p>
        {editable ? (
          <>
            {onPrice && price === null ? (
              <button type="button" className="row-icon" disabled={busy} aria-label={`Changer le prix de ${line.name}`} title="Changer le prix" onClick={() => setPrice(String(line.unitPrice))}>
                <PencilIcon size={17} />
              </button>
            ) : null}
            <QuantityStepper label={`Quantité de ${line.name}`} value={line.quantity} max={100} disabled={busy} onChange={onQuantity} />
            <button type="button" className="row-icon row-icon-danger" disabled={busy} aria-label={`Retirer ${line.name}`} title="Retirer" onClick={onRemove}>
              <TrashIcon size={17} />
            </button>
          </>
        ) : (
          <span className="font-bold tabular-nums">× {line.quantity}</span>
        )}
      </div>
      {editable && onPrice && price !== null ? (
        <div className="flex items-center gap-2">
          <input
            className="input min-w-0 flex-1"
            inputMode="numeric"
            autoFocus
            aria-label={`Prix client de « ${line.name} », en DA l'unité`}
            value={price}
            onChange={(event) => setPrice(event.target.value.replace(/\D/g, "").slice(0, 8))}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                savePrice();
              }
            }}
          />
          <button type="button" className="btn btn-secondary" disabled={busy || price === ""} onClick={savePrice}>
            Changer
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setPrice(null)}>
            Annuler
          </button>
        </div>
      ) : null}
    </li>
  );
}

// Ajouter une pièce du stock, en deux temps comme sur la page Pièces (21/11) : on clique la catégorie (Batterie,
// Afficheur…), puis le bouton « Ajouter » de la pièce voulue. Chaque clic ajoute UNE pièce ; la quantité se règle ensuite
// avec − et + sur sa ligne. Les pièces épuisées ne s'ajoutent pas (une pièce à 0 « ne peut pas entrer dans une réparation »).
function AddPart({ repair }: { repair: RepairDetail }) {
  const seesCost = repairCapabilities(useAdminRole()).seesPartCost;
  const [add, adding] = useAddRepairPartMutation();
  // La pièce en cours d'ajout : son bouton est seul grisé, les autres restent utilisables.
  const [pending, setPending] = useState<number | null>(null);
  const quantityInRepair = (partId: number) => repair.parts.find((line) => line.partId === partId)?.quantity ?? 0;

  async function addOne(partId: number) {
    setPending(partId);
    try {
      await add({ id: repair.id, partId, quantity: 1 }).unwrap();
    } catch {
      // L'erreur RTK Query est affichée sous la liste.
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      <h4 className="label">Ajouter une pièce</h4>
      <PartPicker
        details={(part) => (
          <>
            {seesCost ? (
              <>
                Achat <Cost>{formatPrice(part.purchasePrice)}</Cost> · Vente {formatPrice(part.salePrice)}
              </>
            ) : (
              formatPrice(part.salePrice)
            )}{" "}
            · <StockText stock={part.stock} />
            {quantityInRepair(part.id) > 0 ? ` · déjà ${quantityInRepair(part.id)} dans la fiche` : ""}
          </>
        )}
        action={(part) => (
          <button
            type="button"
            className="btn btn-secondary btn-small shrink-0"
            disabled={part.stock === 0 || pending !== null}
            aria-label={`Ajouter ${part.name}`}
            onClick={() => addOne(part.id)}
          >
            {pending === part.id ? "Ajout…" : "+ Ajouter"}
          </button>
        )}
      />
      {adding.error ? (
        <p role="alert" className="field-error">
          {errorMessage(adding.error)}
        </p>
      ) : null}
    </div>
  );
}
