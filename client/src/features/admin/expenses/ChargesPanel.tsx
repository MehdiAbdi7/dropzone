"use client";

import { useState } from "react";
import { useDeleteExpenseCategoryMutation, useExpenseCategoriesQuery, useFixedChargesQuery, usePayChargeMutation, useVoidExpenseMutation, type FixedCharge } from "@/features/admin/api/expensesApi";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Cost, CostInput } from "@/features/admin/costs/CostGuard";
import { PROFIT_KEY } from "@/features/admin/history/HistoryKpis";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { fullDate } from "@/features/admin/history/historySheet";
import { overdueCharges, parseAmount, rhythmLabel } from "./expensesView";

// Les charges fixes (loyer, salaires, assurance…), chacune à son rythme. La ligne montre la prochaine échéance, en rouge
// quand elle est arrivée. Payer enregistre la dépense au jour choisi, au montant du champ (le montant habituel, modifiable).
// « Annuler » défait le dernier paiement, avec trace. Une dépense occasionnelle se saisit à part, avec « + Dépense ».
export default function ChargesPanel({ today }: { today: string }) {
  const { data: charges = [], error } = useFixedChargesQuery();
  const late = overdueCharges(charges);
  if (charges.length === 0 && !error) return null;

  return (
    <section aria-label="Charges fixes" className="card space-y-3 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">Charges fixes</h2>
        <p className="text-sm text-ink-muted">
          {late.count === 0 ? (
            "Tout est à jour"
          ) : (
            <>
              {late.count} à payer ·{" "}
              <Cost label="Reste à payer" id={PROFIT_KEY}>
                {formatPrice(late.amount)}
              </Cost>
            </>
          )}
        </p>
      </div>
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
      <ul className="divide-y divide-line">
        {charges.map((charge) => (
          // La clé change à chaque échéance payée : le montant et la date repartent de zéro.
          <ChargeRow key={`${charge.categoryId}-${charge.nextDue}`} charge={charge} today={today} />
        ))}
      </ul>
    </section>
  );
}

function ChargeRow({ charge, today }: { charge: FixedCharge; today: string }) {
  const [pay, payState] = usePayChargeMutation();
  const [voidPayment, voidState] = useVoidExpenseMutation();
  const [removeCharge] = useDeleteExpenseCategoryMutation();
  const { data: categories } = useExpenseCategoriesQuery();
  // Combien de paiements (annulés compris) la suppression de la charge emporte.
  const paidCount = categories?.find((category) => category.id === charge.categoryId)?.expenseCount ?? 0;
  const [amount, setAmount] = useState(String(charge.usualAmount));
  const [paidOn, setPaidOn] = useState(today);
  const [problem, setProblem] = useState<string | null>(null);
  const last = charge.lastPayment;

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      setProblem(null);
    } catch (failure) {
      setProblem(errorMessage(failure));
    }
  }

  function submit() {
    const value = parseAmount(amount);
    if (value === null) return setProblem("Un montant supérieur à 0.");
    if (!paidOn || paidOn > today) return setProblem("Une date de paiement qui n'est pas dans le futur.");
    void run(() => pay({ categoryId: charge.categoryId, dueOn: charge.nextDue, paidOn, amount: value }).unwrap());
  }

  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate font-semibold">{charge.name}</p>
          <p className="text-xs text-ink-muted">
            {rhythmLabel(charge.every, charge.unit)} · <span className={charge.overdue ? "font-semibold text-red" : ""}>échéance du {fullDate(charge.nextDue)}</span>
          </p>
        </div>
        <label className="w-40">
          <span className="label">Payée le</span>
          <input type="date" className="input" max={today} value={paidOn} onChange={(event) => setPaidOn(event.target.value)} />
        </label>
        <div className="w-44">
          <span className="label">Montant (DA)</span>
          <CostInput revealKey={PROFIT_KEY} value={amount} onChange={setAmount} />
        </div>
        <button type="button" className="btn btn-primary btn-small" disabled={payState.isLoading} onClick={submit}>
          Payer
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
        {last ? (
          <span>
            Dernier paiement : {fullDate(last.paidOn)},{" "}
            <Cost label={`Dernier paiement de ${charge.name}`} id={PROFIT_KEY}>
              {formatPrice(last.amount)}
            </Cost>{" "}
            (échéance du {fullDate(last.dueOn)}){" "}
            <button type="button" className="underline" disabled={voidState.isLoading} onClick={() => void run(() => voidPayment({ id: last.id, reason: "Paiement annulé" }).unwrap())}>
              Annuler
            </button>
          </span>
        ) : null}
        <ConfirmDialog
          trigger="Supprimer cette charge"
          triggerClassName="text-xs text-red underline"
          title={`Supprimer la charge « ${charge.name} » ?`}
          confirmLabel="Supprimer la charge"
          onConfirm={() => void run(() => removeCharge({ id: charge.categoryId, force: true }).unwrap())}
        >
          {paidCount > 0
            ? `La charge disparaît pour de bon, avec ses ${paidCount} paiement${paidCount > 1 ? "s" : ""}. Le bénéfice de l'historique est recalculé. Ce clic ne se défait pas.`
            : "La charge disparaît pour de bon."}
        </ConfirmDialog>
      </div>
      {problem ? (
        <p role="alert" className="field-error">
          {problem}
        </p>
      ) : null}
    </li>
  );
}
