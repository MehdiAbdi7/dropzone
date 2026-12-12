"use client";

import { useState } from "react";
import { useDeleteExpenseCategoryMutation, useExpenseCategoriesQuery, useFixedChargesQuery, useTickChargeMutation, useVoidExpenseMutation, type FixedCharge } from "@/features/admin/api/expensesApi";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Cost, CostInput } from "@/features/admin/costs/CostGuard";
import { PROFIT_KEY } from "@/features/admin/history/HistoryKpis";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { fullDate } from "@/features/admin/history/historySheet";
import { chargesProgress, parseAmount, periodUnit } from "./expensesView";

// Les charges fixes d'une période, un mois (loyer, abonnements…) ou une année (assurance, loyer payé à l'année) : elles sont
// là à chaque période sans qu'il faille les ressaisir. Cocher une charge enregistre sa dépense, à la date d'aujourd'hui (au
// montant du champ, qui vaut le montant habituel mais se change quand il diffère : une facture d'électricité). Décocher
// annule cette dépense, avec trace. Une dépense occasionnelle n'est pas une
// charge fixe : elle se saisit à part, avec « + Dépense ».
// `period` : « 2026-12 » ou « 2026 ». `label` : ce que le titre dit de la période (« décembre 2026 », « l'année 2026 »).
export default function ChargesPanel({ period, label }: { period: string; label: string }) {
  const { data: charges = [], error } = useFixedChargesQuery(period);
  const progress = chargesProgress(charges);
  if (charges.length === 0 && !error) return null;

  return (
    <section aria-label={`Charges fixes de ${label}`} className="card space-y-3 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">Charges de {label}</h2>
        <p className="text-sm text-ink-muted">
          {progress.paid} sur {progress.total} payée{progress.paid > 1 ? "s" : ""}
          {progress.remaining > 0 ? (
            <>
              {" · reste "}
              <Cost label="Reste à payer" id={PROFIT_KEY}>
                {formatPrice(progress.remaining)}
              </Cost>
            </>
          ) : null}
        </p>
      </div>
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
      <ul className="divide-y divide-line">
        {charges.map((charge) => (
          <ChargeRow key={`${charge.categoryId}-${period}`} charge={charge} period={period} />
        ))}
      </ul>
    </section>
  );
}

function ChargeRow({ charge, period }: { charge: FixedCharge; period: string }) {
  const [tick, tickState] = useTickChargeMutation();
  const [untick, untickState] = useVoidExpenseMutation();
  const [removeCharge] = useDeleteExpenseCategoryMutation();
  const { data: categories } = useExpenseCategoriesQuery();
  // Combien de paiements (tous mois, annulés compris) la suppression de la charge emporte.
  const paidCount = categories?.find((category) => category.id === charge.categoryId)?.expenseCount ?? 0;
  const [amount, setAmount] = useState(String(charge.usualAmount));
  const [problem, setProblem] = useState<string | null>(null);
  const paid = charge.expense !== null;

  async function toggle() {
    try {
      if (charge.expense) {
        await untick({ id: charge.expense.id, reason: "Case décochée" }).unwrap();
      } else {
        const value = parseAmount(amount);
        if (value === null) return setProblem("Un montant supérieur à 0.");
        await tick({ categoryId: charge.categoryId, period, amount: value }).unwrap();
      }
      setProblem(null);
    } catch (failure) {
      setProblem(errorMessage(failure));
    }
  }

  return (
    <li className="space-y-1 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label className="flex min-w-0 flex-1 basis-48 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-[var(--blue)]" checked={paid} disabled={tickState.isLoading || untickState.isLoading} onChange={toggle} />
          <span className="min-w-0">
            <span className={`block truncate font-semibold ${paid ? "" : "text-ink"}`}>{charge.name}</span>
            <span className="block text-xs text-ink-muted">{charge.expense ? `Payée le ${fullDate(charge.expense.spentOn)}` : (periodUnit(period) === "year" ? "À payer cette année" : "À payer ce mois-ci")}</span>
          </span>
        </label>
        {charge.expense ? (
          <Cost label={`Montant de ${charge.name}`} id={PROFIT_KEY}>
            <span className="font-display font-bold tabular-nums">{formatPrice(charge.expense.amount)}</span>
          </Cost>
        ) : (
          <div className="w-44">
            <CostInput revealKey={PROFIT_KEY} value={amount} onChange={setAmount} />
          </div>
        )}
      </div>
      <div className="pl-8">
        <ConfirmDialog
          trigger="Supprimer cette charge"
          triggerClassName="text-xs text-red underline"
          title={`Supprimer la charge « ${charge.name} » ?`}
          confirmLabel="Supprimer la charge"
          onConfirm={() => removeCharge({ id: charge.categoryId, force: true }).unwrap().catch((failure) => setProblem(errorMessage(failure)))}
        >
          {paidCount > 0
            ? `La charge disparaît pour de bon, avec ses ${paidCount} paiement${paidCount > 1 ? "s" : ""} (tous les mois et années). Le bénéfice de l'historique est recalculé. Ce clic ne se défait pas.`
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
