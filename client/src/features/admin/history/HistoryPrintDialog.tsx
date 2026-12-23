"use client";

import { useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import EditDialog from "@/features/admin/products/EditDialog";

// Les parties à cocher : l'Historique et les Dépenses (06/12) ont chacune les leurs, la fenêtre est la même.
export type PrintChoice<K extends string> = { key: K; label: string };

// La fenêtre « Imprimer » de l'Historique (06/12) : le patron coche ce qu'il veut sur la feuille. Bilan et liste cochés
// par défaut. Le bénéfice suit le code des prix d'achat : s'il est caché, un bouton propose de le débloquer d'abord.
// Deux sorties : « Télécharger en PDF » (un fichier, ce qui marche aussi sur téléphone) et « Imprimer » (la fenêtre
// d'impression du navigateur, sur ordinateur).
export default function HistoryPrintDialog<K extends string>({
  choices,
  initial,
  visibleText = "Le bénéfice sera imprimé.",
  hiddenText = "Bénéfice masqué : il ne sera pas imprimé.",
  open,
  onClose,
  onPrint,
  onDownload,
  busy,
  error,
  profitVisible,
  onRevealProfit,
  summary,
}: {
  open: boolean;
  onClose: () => void;
  // Les parties proposées, et celles cochées au départ.
  choices: PrintChoice<K>[];
  initial: K[];
  // Ce que dit la fenêtre selon que le code des prix d'achat est saisi ou non.
  visibleText?: string;
  hiddenText?: string;
  onPrint: (sections: K[]) => void;
  onDownload: (sections: K[]) => void;
  busy: boolean;
  error: string | null;
  profitVisible: boolean;
  onRevealProfit: () => void;
  // « Livraisons · Décembre 2026 · statut Annulée » : ce que la feuille va suivre.
  summary: string;
}) {
  const [sections, setSections] = useState<K[]>(initial);
  const toggle = (key: K) => setSections((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));

  return (
    <EditDialog open={open} title="Imprimer" size="sm" onClose={onClose} closeLabel="Annuler">
      <div className="space-y-4">
        <p className="text-sm text-ink-muted">La feuille suit ce qui est affiché : {summary}.</p>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold">Sur la feuille</legend>
          {choices.map((section) => (
            <label key={section.key} className="flex cursor-pointer items-center gap-3 rounded-lg bg-surface-2 px-3 py-2.5 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--blue)]" checked={sections.includes(section.key)} onChange={() => toggle(section.key)} />
              {section.label}
            </label>
          ))}
        </fieldset>
        {profitVisible ? (
          <p className="text-sm">{visibleText}</p>
        ) : (
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            {hiddenText}
            <button type="button" className="btn btn-secondary btn-small" onClick={onRevealProfit}>
              Saisir le code
            </button>
          </p>
        )}
        {error ? (
          <p role="alert" className="field-error">
            {error}
          </p>
        ) : null}
        {busy ? (
          <p role="status" className="text-sm text-ink-muted">
            Préparation de la feuille…
          </p>
        ) : null}
        <DialogFooter>
          <button type="button" className="btn btn-secondary" disabled={busy || sections.length === 0} onClick={() => onPrint(sections)}>
            Imprimer
          </button>
          <button type="button" className="btn btn-primary" disabled={busy || sections.length === 0} onClick={() => onDownload(sections)}>
            Télécharger en PDF
          </button>
        </DialogFooter>
      </div>
    </EditDialog>
  );
}
