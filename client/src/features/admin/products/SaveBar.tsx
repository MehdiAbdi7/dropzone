import type { ReactNode } from "react";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { WARRANTY_MAX } from "./productDraft";
import { useCanEdit } from "@/features/admin/ReadOnly";

// Ce qui bloque l'envoi (trois contrôles faits par le formulaire), sinon l'erreur de l'API.
function Problems({
  missingOrigins,
  missingBoxes,
  badWarranties,
  error,
}: {
  missingOrigins: string[];
  missingBoxes: string[];
  badWarranties: string[];
  error: unknown;
}) {
  const serverErrors = Object.entries(fieldErrors(error));
  return (
    <div aria-live="polite" className="text-sm">
      {missingOrigins.length > 0 || missingBoxes.length > 0 || badWarranties.length > 0 ? (
        <>
          {missingOrigins.length > 0 ? (
            <p className="font-semibold text-red">
              Dites si chaque pièce changée est d&apos;origine ou compatible : {missingOrigins.join(", ")}.
            </p>
          ) : null}
          {missingBoxes.length > 0 ? <p className="font-semibold text-red">Choisissez la boîte de : {missingBoxes.join(", ")}.</p> : null}
          {badWarranties.length > 0 ? (
            <p className="font-semibold text-red">
              La garantie va de 1 à {WARRANTY_MAX} mois : {badWarranties.join(", ")}.
            </p>
          ) : null}
        </>
      ) : error ? (
        <div className="text-red">
          <p className="font-semibold">{errorMessage(error)}</p>
          {serverErrors.length > 0 ? (
            <ul className="list-disc pl-5">
              {serverErrors.map(([field, messages]) => (
                <li key={field}>
                  {field} : {messages.join(", ")}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

type ProblemProps = { missingOrigins: string[]; missingBoxes: string[]; badWarranties: string[]; error: unknown };

// La barre du bas de la création d'un produit : ce qui bloque l'envoi et « Créer le produit ». Le produit est toujours
// visible depuis le 23/11 (le brouillon se règle sur chaque variante) : plus de choix Brouillon / Publié ici.
export default function SaveBar({
  isLoading,
  canSubmit,
  submitLabel,
  todo = [],
  ...problems
}: ProblemProps & {
  isLoading: boolean;
  canSubmit: boolean;
  submitLabel: string;
  // Ce qui manque à la fiche d'un accessoire (05/12) : tant qu'il en reste, le bouton est inactif.
  todo?: string[];
}) {
  if (!useCanEdit()) return null;
  return (
    <div className="card sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 space-y-2 p-3 sm:ml-auto sm:flex sm:w-fit sm:max-w-full sm:items-center sm:gap-3 sm:space-y-0 sm:p-2 lg:bottom-4 [&>div:empty]:hidden">
      <Problems {...problems} />
      {todo.length > 0 ? <p className="text-sm font-semibold">À compléter : {todo.join(", ")}.</p> : null}
      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={isLoading || !canSubmit || todo.length > 0}>
          {isLoading ? "Enregistrement…" : submitLabel}
        </button>
      </div>
    </div>
  );
}

// Le pied d'une fenêtre d'un produit existant (23/11) : chaque fenêtre s'enregistre seule. « Annuler » remet ce que
// l'API a reçu ; « Enregistrer » ne s'allume que si quelque chose a changé. `children` : ce qui va au-dessus des boutons
// (le statut d'une variante, la confirmation d'un retrait).
export function WindowFooter({
  isLoading,
  canSave,
  onCancel,
  onSave,
  children,
  ...problems
}: ProblemProps & { isLoading: boolean; canSave: boolean; onCancel: () => void; onSave: () => void; children?: ReactNode }) {
  // En consultation, rien à enregistrer : pas de pied du tout.
  if (!useCanEdit()) return null;
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 space-y-2 border-t border-line bg-surface px-4 py-3 sm:-mx-5 sm:-mb-5 sm:px-5">
      <Problems {...problems} />
      {/* Une ligne : ce qui est propre à la fenêtre (le statut d'une variante) à gauche, les deux boutons à droite. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {children ? <div className="min-w-0">{children}</div> : null}
        <div className="ml-auto flex gap-2">
          <button type="button" className="btn" onClick={onCancel} disabled={isLoading}>
            Annuler
          </button>
          <button type="button" className="btn btn-primary" onClick={onSave} disabled={isLoading || !canSave}>
            {isLoading ? "Enregistrement…" : canSave ? "Enregistrer" : "Rien à enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}
