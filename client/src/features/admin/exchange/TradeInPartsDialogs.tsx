"use client";

import { useState, type FormEvent } from "react";
import { useDismantleTradeInMutation, useUseTradeInPartMutation, type TradeInRow } from "@/features/admin/api/exchangeApi";
import { usePartsQuery, type PartRow } from "@/features/admin/api/partsApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import PartPicker, { Stepper, StockText } from "@/features/admin/parts/PartPicker";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { addSalvage, dismantleBody, newPartProblem, salvageKey, setSalvageQuantity, type SalvageLine } from "./tradeInPartsRules";

const nameOf = (tradeIn: TradeInRow) => `${tradeIn.deviceModel.brand} ${tradeIn.deviceModel.name}`;
// Le bas d'une fenêtre : le choix fait et son bouton restent visibles pendant qu'on fait défiler.
const BAR = "sticky bottom-0 -mx-4 -mb-4 space-y-3 border-t border-line bg-surface p-4 sm:-mx-5 sm:-mb-5 sm:px-5";

// « Démonter pour pièces » (étape 6, cahier §8) : l'appareil en panne laissé par un remplacement sous garantie n'est plus
// réparable. On touche la catégorie, puis les pièces récupérées ; une pièce qui n'est pas encore dans la liste se crée
// sur place (nom et prix de revente). Elles entrent au stock à 0 DA et la reprise disparaît : le dire avant de valider.
export function DismantleDialog({ open, tradeIn, onClose }: { open: boolean; tradeIn: TradeInRow; onClose: () => void }) {
  return (
    <EditDialog open={open} title={`Démonter pour pièces : ${nameOf(tradeIn)}`} size="md" onClose={onClose} closeLabel="Annuler">
      <DismantleForm tradeIn={tradeIn} onDone={onClose} />
    </EditDialog>
  );
}

// Monté seulement fenêtre ouverte : la liste des pièces récupérées repart vide à chaque ouverture.
function DismantleForm({ tradeIn, onDone }: { tradeIn: TradeInRow; onDone: () => void }) {
  const [lines, setLines] = useState<SalvageLine[]>([]);
  const [dismantle, { isLoading, error }] = useDismantleTradeInMutation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lines.length === 0) return;
    try {
      await dismantle({ id: tradeIn.id, parts: dismantleBody(lines) }).unwrap();
      onDone();
    } catch {
      // L'erreur RTK Query est affichée au-dessus du bouton ; la saisie reste telle quelle.
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-ink-muted">
        Les pièces récupérées entrent au stock à 0 DA l&apos;unité et la reprise disparaît de cette liste : cela ne s&apos;annule pas.
      </p>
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
            onClick={() => setLines((current) => addSalvage(current, { partId: part.id, name: part.name, quantity: 1 }))}
          >
            + Récupérer
          </button>
        )}
        footer={(categoryId) => <NewPartFields categoryId={categoryId} onAdd={(line) => setLines((current) => addSalvage(current, line))} />}
      />

      <div className={BAR}>
        {lines.length ? (
          <ul className="max-h-40 space-y-2 overflow-y-auto" aria-label="Pièces récupérées">
            {lines.map((line, index) => (
              <li key={salvageKey(line)} className="flex items-center justify-between gap-2">
                <p className="min-w-0 text-sm font-semibold leading-snug">
                  {line.name}
                  {"salePrice" in line ? <span className="block text-xs font-normal text-ink-muted">Nouvelle pièce · {formatPrice(line.salePrice)}</span> : null}
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  {/* « − » à 1 retire la ligne. */}
                  <Stepper name={line.name} value={line.quantity} min={0} onChange={(quantity) => setLines((current) => setSalvageQuantity(current, index, quantity))} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">Aucune pièce récupérée pour l&apos;instant.</p>
        )}
        {error ? (
          <p role="alert" className="field-error">
            {errorMessage(error)}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary w-full" disabled={isLoading || lines.length === 0}>
          {isLoading ? "Enregistrement…" : "Démonter et récupérer les pièces"}
        </button>
      </div>
    </form>
  );
}

// La pièce récupérée n'est pas dans la liste : son nom et son prix de revente, dans la catégorie ouverte au-dessus.
function NewPartFields({ categoryId, onAdd }: { categoryId: number; onAdd: (line: SalvageLine) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const { data: parts } = usePartsQuery("");
  const problem = newPartProblem(name, price, parts ?? []);

  if (!open) {
    return (
      <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen(true)}>
        + Une pièce qui n&apos;est pas dans la liste
      </button>
    );
  }

  function add() {
    if (problem) return;
    onAdd({ name: name.trim(), categoryId, salePrice: Number(price), quantity: 1 });
    setName("");
    setPrice("");
    setOpen(false);
  }

  return (
    <fieldset className="space-y-2 rounded-lg border border-line bg-surface p-3">
      <legend className="label">Nouvelle pièce, dans la catégorie ouverte</legend>
      <div className="grid gap-2 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
        <label className="text-sm font-semibold">
          <span className="label">Nom de la pièce</span>
          <input className="input" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="text-sm font-semibold">
          <span className="label">Prix de revente (DA)</span>
          <input className="input" inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value.replace(/\D/g, ""))} />
        </label>
        <button type="button" className="btn btn-primary" disabled={problem !== null} onClick={add}>
          Ajouter
        </button>
      </div>
      {problem && (name || price) ? <p className="text-sm text-ink-muted">{problem}</p> : null}
    </fieldset>
  );
}

// « Utiliser une pièce » pour remettre la reprise en état : la pièce sort du stock et son prix d'achat s'ajoute au coût de
// l'appareil. On choisit puis on confirme : sur une reprise, une pièce utilisée ne se retire plus.
export function UsePartDialog({ open, tradeIn, onClose }: { open: boolean; tradeIn: TradeInRow; onClose: () => void }) {
  return (
    <EditDialog open={open} title={`Utiliser une pièce : ${nameOf(tradeIn)}`} size="md" onClose={onClose} closeLabel="Annuler">
      <UsePartForm tradeIn={tradeIn} onDone={onClose} />
    </EditDialog>
  );
}

function UsePartForm({ tradeIn, onDone }: { tradeIn: TradeInRow; onDone: () => void }) {
  const [chosen, setChosen] = useState<PartRow | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [spendPart, { isLoading, error }] = useUseTradeInPartMutation();
  const cost = chosen ? chosen.purchasePrice * quantity : 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!chosen) return;
    try {
      await spendPart({ id: tradeIn.id, partId: chosen.id, quantity }).unwrap();
      onDone();
    } catch {
      // L'erreur RTK Query est affichée au-dessus du bouton ; le choix reste.
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <PartPicker
        modelId={tradeIn.deviceModel.id}
        allCategories
        details={(part) => (
          <>
            Achat <Cost>{formatPrice(part.purchasePrice)}</Cost> · <StockText stock={part.stock} />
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
            }}
          >
            {chosen?.id === part.id ? "Choisie" : "Choisir"}
          </button>
        )}
      />

      <div className={BAR}>
        {chosen ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 font-semibold leading-snug">{chosen.name}</p>
              <div className="flex shrink-0 items-center gap-2">
                <Stepper name={chosen.name} value={quantity} max={Math.min(chosen.stock, 100)} onChange={setQuantity} />
              </div>
            </div>
            <p className="text-sm" aria-live="polite">
              S&apos;ajoute au coût de l&apos;appareil : <Cost label="Prix d'achat de la pièce">{formatPrice(cost)}</Cost>, soit{" "}
              <Cost label="Coût de l'appareil">{formatPrice(tradeIn.price + tradeIn.repairCost + cost)}</Cost> en tout.
            </p>
          </>
        ) : (
          <p className="text-sm text-ink-muted">Choisis la pièce utilisée.</p>
        )}
        {error ? (
          <p role="alert" className="field-error">
            {errorMessage(error)}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary w-full" disabled={isLoading || !chosen}>
          {isLoading ? "Enregistrement…" : "Utiliser la pièce"}
        </button>
      </div>
    </form>
  );
}
