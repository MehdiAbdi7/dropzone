"use client";

import { useState } from "react";
import { CheckIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import { useChoicesQuery, useCreateChoiceMutation } from "@/features/admin/api/choicesApi";
import { type PickedUsage, usageSlug } from "@/features/shop/usage";
import UsageCard from "@/features/shop/UsageCard";
import { UsageIcon } from "@/features/shop/usageIcons";
import { errorMessage } from "@/lib/errors";

// L'usage d'un PC (27/12, demande de Mehdi) : toucher un usage ouvre ce qu'il permet avec ses trois gammes ; il n'est pris
// qu'après confirmation. La gamme se choisit ensuite sur chaque configuration. Un usage qui manque s'ajoute à la liste.
export default function UsageChooser({ value, onChange }: { value: PickedUsage[]; onChange: (next: PickedUsage[]) => void }) {
  const { data: choices } = useChoicesQuery();
  const [createChoice, { isLoading, error }] = useCreateChoiceMutation();
  const [asked, setAsked] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const list = choices?.values.usage ?? [];
  // Un usage déjà sur le PC mais retiré de la liste reste visible.
  const labels = [...list.map((one) => one.label), ...value.map((one) => one.label).filter((label) => !list.some((one) => one.label === label))];
  const mine = value.find((one) => one.label === asked);

  const confirm = () => {
    if (asked && !mine) onChange([...value, { label: asked, tier: null }]);
    setAsked(null);
  };
  async function add() {
    const label = draft.trim();
    if (!label) return;
    try {
      await createChoice({ group: "usage", label }).unwrap();
      setDraft("");
      setAsked(label);
    } catch {
      // L'erreur est affichée sous le champ.
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2">
        {labels.map((label) => {
          const picked = value.find((one) => one.label === label);
          return (
            <button key={label} type="button" aria-haspopup="dialog" onClick={() => setAsked(label)} className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold ${picked ? "border-blue bg-blue-soft" : "border-line bg-surface-2"}`}>
              <span className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className="shrink-0 text-blue-ink">
                  <UsageIcon slug={usageSlug(label)} size={22} />
                </span>
                {label}
              </span>
              {picked ? <CheckIcon size={16} className="shrink-0 text-blue-ink" /> : null}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <input
          aria-label="Nouvel usage"
          className="input min-w-0 flex-1"
          placeholder="Un usage qui manque…"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            void add();
          }}
        />
        <button type="button" className="btn btn-secondary btn-small" disabled={isLoading || !draft.trim()} onClick={add}>
          Ajouter
        </button>
      </div>
      {error ? <p className="field-error">{errorMessage(error)}</p> : null}

      <Window open={asked !== null} label={asked ?? "Usage"} size="sm" onClose={() => setAsked(null)}>
        <WindowHead title="Ce PC est fait pour ça ?" closeLabel="Annuler" onClose={() => setAsked(null)} />
        <WindowBody>
          <ul>
            <UsageCard usage={{ label: asked ?? "", description: list.find((one) => one.label === asked)?.description ?? null }} />
          </ul>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {mine ? (
              <button
                type="button"
                className="btn btn-danger btn-small"
                onClick={() => {
                  onChange(value.filter((one) => one.label !== asked));
                  setAsked(null);
                }}
              >
                Retirer cet usage
              </button>
            ) : null}
            <button type="button" className="btn btn-primary" onClick={confirm}>
              Confirmer
            </button>
          </div>
        </WindowBody>
      </Window>
    </div>
  );
}
