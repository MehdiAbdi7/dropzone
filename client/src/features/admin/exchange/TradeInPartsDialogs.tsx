"use client";

import { useIsOwner } from "@/features/admin/AdminRoleContext";
import { useRef, useId, useState, type FormEvent } from "react";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import { useDismantleTradeInMutation, useUseTradeInPartMutation, type TradeInRow } from "@/features/admin/api/exchangeApi";
import { usePartCategoriesQuery, type PartRow } from "@/features/admin/api/partsApi";
import { Cost, CostInput } from "@/features/admin/costs/CostGuard";
import { TrashIcon } from "@/components/ui/icons";
import QuantityStepper from "@/features/cart/QuantityStepper";
import PartPicker, { StockText } from "@/features/admin/parts/PartPicker";
import PartStateFields from "@/features/admin/parts/PartStateFields";
import { isBatteryCategory } from "@/features/admin/parts/partsView";
import { DialogFooter } from "@/components/ui/DialogFooter";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { addLine, dismantleBody, guessReplacedPart, recoveredTotal, type DismantleLine } from "./tradeInPartsRules";

const nameOf = (tradeIn: TradeInRow) => `${tradeIn.deviceModel.brand} ${tradeIn.deviceModel.name}`;

// « Démonter pour pièces » (14/12) : on tire des pièces de l'appareil, chacune avec son état et le prix d'achat auquel on
// l'achète d'habitude. Ce que l'appareil a coûté moins ce total est la perte du jour. Sur ordinateur, la liste du stock à
// gauche et les pièces récupérées à droite.
export function DismantleDialog({ open, tradeIn, onClose }: { open: boolean; tradeIn: TradeInRow; onClose: () => void }) {
  return (
    <EditDialog open={open} title="Démonter pour pièces" sub={nameOf(tradeIn)} onClose={onClose} closeLabel="Annuler">
      <DismantleForm tradeIn={tradeIn} onDone={onClose} />
    </EditDialog>
  );
}

// Monté seulement fenêtre ouverte : la liste des pièces récupérées repart vide à chaque ouverture.
function DismantleForm({ tradeIn, onDone }: { tradeIn: TradeInRow; onDone: () => void }) {
  const [lines, setLines] = useState<DismantleLine[]>([]);
  // La clé de chaque ligne : elle ne change pas quand on tape son nom.
  const nextKey = useRef(0);
  const { data: categories } = usePartCategoriesQuery();
  // Le bouton est dans le bas de la fenêtre, hors du formulaire : il le retrouve par cet id.
  const formId = useId();
  const [dismantle, { isLoading, error }] = useDismantleTradeInMutation();
  const { parts, error: problem } = dismantleBody(lines);
  const cost = tradeIn.price + (tradeIn.repairCost ?? 0);
  const loss = cost - recoveredTotal(lines);
  // Un seul code débloque les prix d'achat de cette fenêtre.
  const costKey = `dismantle:${tradeIn.id}`;

  const add = (line: Omit<DismantleLine, "key" | "quantity" | "health">) =>
    setLines((current) => addLine(current, { ...line, key: (nextKey.current += 1), quantity: 1, health: "" }));
  const change = (key: number, patch: Partial<DismantleLine>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problem || loss < 0) return;
    try {
      await dismantle({ id: tradeIn.id, parts }).unwrap();
      onDone();
    } catch {
      // L'erreur RTK Query est affichée au-dessus du bouton ; la saisie reste telle quelle.
    }
  }

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <PartPicker
          modelId={tradeIn.deviceModel.id}
          details={(part) => (
            <>
              {formatPrice(part.salePrice)} · <StockText stock={part.stock} />
            </>
          )}
          action={(part) => (
            <button
              type="button"
              className="btn btn-secondary btn-small shrink-0"
              aria-label={`Récupérer ${part.name}`}
              onClick={() =>
                add({
                  isNew: false,
                  name: part.name,
                  categoryId: part.categoryId,
                  compatible: part.compatible ?? false,
                  salePrice: String(part.salePrice),
                  // Absent sans le code : à saisir.
                  unitCost: part.purchasePrice != null ? String(part.purchasePrice) : "",
                })
              }
            >
              + Récupérer
            </button>
          )}
          footer={(categoryId) => (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => add({ isNew: true, name: "", categoryId, compatible: false, salePrice: "", unitCost: "" })}
            >
              + Une pièce qui n&apos;est pas dans la liste
            </button>
          )}
        />

        {lines.length ? (
          <ul className="space-y-2 lg:max-h-[50dvh] lg:overflow-y-auto" aria-label="Pièces récupérées">
            {lines.map((line) => (
              <li key={line.key} className="space-y-2 rounded-lg border border-line bg-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  {line.isNew ? (
                    <input
                      className="input min-w-0 flex-1"
                      maxLength={80}
                      aria-label="Nom de la pièce"
                      placeholder="Nom de la nouvelle pièce"
                      value={line.name}
                      onChange={(event) => change(line.key, { name: event.target.value })}
                    />
                  ) : (
                    <p className="min-w-0 font-semibold leading-snug">{line.name}</p>
                  )}
                  <div className="flex shrink-0 items-center gap-2">
                    <QuantityStepper label={`Quantité de ${line.name || "la pièce"}`} value={line.quantity} max={100} onChange={(quantity) => change(line.key, { quantity })} />
                    <button
                      type="button"
                      className="row-icon row-icon-danger"
                      aria-label={`Retirer ${line.name || "la pièce"}`}
                      title="Retirer"
                      onClick={() => setLines((current) => current.filter((other) => other.key !== line.key))}
                    >
                      <TrashIcon size={17} />
                    </button>
                  </div>
                </div>
                <PartStateFields
                  salvagedOnly
                  battery={isBatteryCategory(categories?.find((category) => category.id === line.categoryId)?.name)}
                  value={{ salvaged: true, compatible: line.compatible, health: line.health }}
                  onChange={({ compatible, health }) => change(line.key, { compatible, health })}
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-sm font-semibold">
                    <span className="label">Prix d&apos;achat (DA)</span>
                    <CostInput revealKey={costKey} value={line.unitCost} onChange={(unitCost) => change(line.key, { unitCost })} />
                  </label>
                  <label className="text-sm font-semibold">
                    <span className="label">Prix de vente (DA)</span>
                    <input className="input" inputMode="numeric" value={line.salePrice} onChange={(event) => change(line.key, { salePrice: event.target.value.replace(/\D/g, "") })} />
                  </label>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-line p-4 text-sm text-ink-muted">
            Touchez « Récupérer » sur chaque pièce tirée de l&apos;appareil. Elle entre au stock, la reprise quitte la liste, et cela ne
            s&apos;annule pas.
          </p>
        )}
      </div>

      <DialogFooter>
        <div className="w-full space-y-3">
          <p className="text-sm" aria-live="polite">
            Coût de l&apos;appareil{" "}
            <Cost id={costKey} label="Coût de l'appareil">
              {formatPrice(cost)}
            </Cost>{" "}
            · Pièces récupérées{" "}
            <Cost id={costKey} label="Valeur des pièces">
              {formatPrice(recoveredTotal(lines))}
            </Cost>{" "}
            ·{" "}
            <span className="font-bold">
              {loss < 0 ? "Trop " : "Perte "}
              <Cost id={costKey} label="Perte">
                {formatPrice(Math.abs(loss))}
              </Cost>
            </span>
          </p>
          {loss < 0 ? <p className="field-error">Les pièces valent plus que l&apos;appareil : baissez leurs prix d&apos;achat.</p> : null}
          {problem && lines.length ? <p className="text-sm text-ink-muted">{problem}</p> : null}
          {error ? (
            <p role="alert" className="field-error">
              {errorMessage(error)}
            </p>
          ) : null}
        </div>
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || problem !== null || loss < 0}>
          {isLoading ? "Enregistrement…" : "Démonter et compter la perte"}
        </button>
      </DialogFooter>
    </form>
  );
}

// « Utiliser une pièce » pour remettre la reprise en état : la pièce sort du stock et son prix d'achat s'ajoute au coût de
// l'appareil. On choisit puis on confirme : sur une reprise, une pièce utilisée ne se retire plus.
export function UsePartDialog({ open, tradeIn, onClose }: { open: boolean; tradeIn: TradeInRow; onClose: () => void }) {
  return (
    <EditDialog open={open} title="Utiliser une pièce" sub={nameOf(tradeIn)} size="md" onClose={onClose} closeLabel="Annuler">
      <UsePartForm tradeIn={tradeIn} onDone={onClose} />
    </EditDialog>
  );
}

function UsePartForm({ tradeIn, onDone }: { tradeIn: TradeInRow; onDone: () => void }) {
  const formId = useId();
  const [chosen, setChosen] = useState<PartRow | null>(null);
  const [quantity, setQuantity] = useState(1);
  // La ligne à noter sur la fiche : `undefined`, on propose ; `""`, ne rien noter.
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const { data: categories } = usePartCategoriesQuery();
  const { data: choices } = useChoicesQuery();
  const labels = (choices?.values.replaced_part ?? []).map((choice) => choice.label);
  const guess = chosen ? guessReplacedPart(labels, chosen.name, categories?.find((category) => category.id === chosen.categoryId)?.name ?? "") : null;
  const replacedPart = picked ?? guess ?? "";
  const [spendPart, { isLoading, error }] = useUseTradeInPartMutation();
  // Sans prix d'achat reçu (autre compte que le Gérant), rien à additionner.
  const owner = useIsOwner();
  const cost = owner && chosen ? chosen.purchasePrice * quantity : 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!chosen) return;
    try {
      await spendPart({ id: tradeIn.id, partId: chosen.id, quantity, replacedPart: replacedPart || undefined }).unwrap();
      onDone();
    } catch {
      // L'erreur RTK Query est affichée au-dessus du bouton ; le choix reste.
    }
  }

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
      <PartPicker
        modelId={tradeIn.deviceModel.id}
        allCategories
        details={(part) => (
          <>
            {owner ? (
              <>
                Achat <Cost>{formatPrice(part.purchasePrice)}</Cost> ·{" "}
              </>
            ) : null}
            <StockText stock={part.stock} />
          </>
        )}
        action={(part) => (
          <button
            type="button"
            className={`btn btn-small shrink-0 ${chosen?.id === part.id ? "btn-primary" : "btn-secondary"}`}
            disabled={part.stock === 0}
            aria-pressed={chosen?.id === part.id}
            aria-label={`Choisir ${part.name}`}
            onClick={() => {
              setChosen(part);
              setQuantity(1);
              setPicked(undefined);
            }}
          >
            {chosen?.id === part.id ? "Choisie" : "Choisir"}
          </button>
        )}
      />

      <DialogFooter>
        <div className="w-full space-y-3">
          {chosen ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 font-semibold leading-snug">{chosen.name}</p>
                <div className="flex shrink-0 items-center gap-2">
                  <QuantityStepper label={`Quantité de ${chosen.name}`} value={quantity} max={Math.min(chosen.stock, 100)} onChange={setQuantity} />
                </div>
              </div>
              <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                Sur la fiche, pièce remplacée
                <select className="input w-auto min-w-48" value={replacedPart} onChange={(event) => setPicked(event.target.value)}>
                  <option value="">Ne rien noter</option>
                  {labels.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {owner ? (
                <p className="text-sm" aria-live="polite">
                  S&apos;ajoute au coût de l&apos;appareil : <Cost label="Prix d'achat de la pièce">{formatPrice(cost)}</Cost>, soit{" "}
                  <Cost label="Coût de l'appareil">{formatPrice(tradeIn.price + tradeIn.repairCost + cost)}</Cost> en tout.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-ink-muted">Choisissez la pièce utilisée.</p>
          )}
          {error ? (
            <p role="alert" className="field-error">
              {errorMessage(error)}
            </p>
          ) : null}
        </div>
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || !chosen}>
          {isLoading ? "Enregistrement…" : "Utiliser la pièce"}
        </button>
      </DialogFooter>
    </form>
  );
}
