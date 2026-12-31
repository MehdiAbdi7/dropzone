"use client";

import { useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { CheckIcon, ChevronDownIcon, GridIcon, UserIcon, ZapIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import { USAGE_TIERS, type UsageGroup, usageLines, usageSlug } from "./usage";
import { useUsagesQuery } from "./usageApi";
import { UsageIcon } from "./usageIcons";

const INFO_ICONS = [UserIcon, ZapIcon, CheckIcon];
const isTier = (title: string | null) => USAGE_TIERS.some((one) => one.label === title);

const Step = ({ number, title, note }: { number: number; title: string; note?: string }) => (
  <p className="mb-2 flex flex-wrap items-center gap-2">
    <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-blue text-sm font-bold text-on-brand">
      {number}
    </span>
    <span className="text-base font-bold">{title}</span>
    {note ? <span className="text-xs text-ink-muted">{note}</span> : null}
  </p>
);

// « Vous faites quoi avec ? » (27/12, demande de Mehdi) : un seul champ à la place d'une rangée de petits boutons. Il ouvre
// les usages en grandes cases ; dessous, la gamme et ce que l'usage choisi permet. `value` : « gaming » ou « gaming.haut ».
export default function UsagePicker({ value, usages, count, onPick }: { value: string | null; usages: UsageGroup[]; count: (wanted: string | null) => number; onPick: (wanted: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(value);
  const { data } = useUsagesQuery();
  const [slug, tier] = draft?.split(".") ?? [];
  const chosen = usages.find((one) => one.slug === value?.split(".")[0]);
  const chosenTier = USAGE_TIERS.find((one) => one.slug === value?.split(".")[1]);
  const lines = usageLines(data?.find((one) => usageSlug(one.label) === slug)?.description);
  const found = count(draft);
  const chosenDraft = usages.find((one) => one.slug === slug);
  const pick = (wanted: string | null) => {
    setOpen(false);
    onPick(wanted);
  };
  return (
    <>
      <button
        type="button"
        className="usage-field"
        aria-haspopup="dialog"
        aria-label={`Vous faites quoi avec ? ${[chosen?.label ?? "Tous les usages", chosenTier?.label].filter(Boolean).join(", ")}`}
        onClick={() => {
          setDraft(value);
          setOpen(true);
        }}
      >
        <span aria-hidden="true" className="shrink-0 text-blue-ink">
          {chosen ? <UsageIcon slug={chosen.slug} size={20} /> : <GridIcon size={20} />}
        </span>
        {/* La gamme sous l'usage (30/12, demande de Mehdi) : à côté, elle coupait son nom, et le cachait sur téléphone. */}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate font-semibold sm:hidden">{chosen?.label ?? "Vous faites quoi avec ?"}</span>
          <span className="block truncate font-semibold max-sm:hidden">{chosen?.label ?? "Tous les usages"}</span>
          {chosenTier ? (
            <span className="tier-name block truncate text-[0.65rem] font-bold sm:text-[0.6875rem]" data-tier={chosenTier.slug}>
              {chosenTier.label}
            </span>
          ) : null}
        </span>
        <span className="results-chevron">
          <ChevronDownIcon size={16} />
        </span>
      </button>
      <Window open={open} label="Vous faites quoi avec ?" onClose={() => setOpen(false)}>
        <WindowHead title="Vous faites quoi avec ?" onClose={() => setOpen(false)} />
        <WindowBody>
          {/* Deux étapes numérotées (27/12, demande de Mehdi : on ne voyait pas qu'il y avait une gamme à choisir). L'usage pris,
              ses cases se replient en une ligne : les gammes sont tout de suite à l'écran. */}
          <Step number={1} title="Votre usage" />
          {chosenDraft ? (
            <div className="flex items-center gap-3 rounded-xl border border-blue bg-blue-soft px-3 py-2.5">
              <span aria-hidden="true" className="text-blue-ink">
                <UsageIcon slug={chosenDraft.slug} size={22} />
              </span>
              <span className="min-w-0 flex-1 text-sm font-bold">{chosenDraft.label}</span>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => setDraft(null)}>
                Changer
              </button>
            </div>
          ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {usages.map((usage) => {
                  const total = count(usage.slug);
                  const who = usageLines(data?.find((one) => one.label === usage.label)?.description).find((line) => line.title === "Pour qui");
                  return (
                    <button key={usage.slug} type="button" className="usage-tile" aria-pressed={slug === usage.slug} disabled={total === 0 && slug !== usage.slug} onClick={() => setDraft(usage.slug)}>
                      <span className="flex items-center justify-between gap-2">
                        <span aria-hidden="true" className="text-blue-ink">
                          <UsageIcon slug={usage.slug} size={32} />
                        </span>
                        <span className="text-xs text-ink-muted">{total} PC</span>
                      </span>
                      <span className="text-sm font-bold leading-tight">{usage.label}</span>
                      {who ? <span className="text-xs text-ink-muted">{who.text}</span> : null}
                    </button>
                  );
                })}
              </div>
          )}
          <div className="mt-5 space-y-3">
            <Step number={2} title="Votre gamme" note={slug ? "Sans choix, vous les verrez toutes." : "Choisissez d’abord l’usage."} />
            {slug ? (
              <>
              <div role="group" aria-label="Gamme" className="grid gap-2 sm:grid-cols-3">
                {USAGE_TIERS.map((one) => {
                  const total = count(`${slug}.${one.slug}`);
                  const on = tier === one.slug;
                  return (
                    <button key={one.slug} type="button" className="usage-tile" data-tier={one.slug} aria-pressed={on} disabled={total === 0 && !on} onClick={() => setDraft(on ? slug : `${slug}.${one.slug}`)}>
                      <span className="tier-name text-sm font-bold">{one.label}</span>
                      <span className="flex-1 text-xs text-ink-muted">{lines.find((line) => line.title === one.label)?.text}</span>
                      <span className="text-xs font-semibold text-blue-ink">{total === 0 ? "Aucun PC en ce moment" : `${total} PC`}</span>
                    </button>
                  );
                })}
              </div>
              {/* Pour qui, ce qu'il fait tourner, quoi viser : de l'information, sans fond ni cadre pour ne pas passer pour un
                    choix (27/12, demande de Mehdi). */}
                <dl className="space-y-2 border-t border-line pt-3 text-sm">
                  {lines.filter((line) => !isTier(line.title)).map((line, index) => {
                    const Icon = INFO_ICONS[index % INFO_ICONS.length];
                    return (
                      <div key={line.title ?? line.text} className="flex gap-2">
                        <span aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted">
                          <Icon size={15} />
                        </span>
                        <div className="min-w-0 text-ink-muted">
                          {line.title ? <dt className="inline font-bold text-ink">{line.title} : </dt> : null}
                          <dd className="inline">{line.text}</dd>
                        </div>
                      </div>
                    );
                  })}
                </dl>
              </>
            ) : null}
          </div>
          <DialogFooter>
            {value || draft ? (
              <button type="button" className="btn btn-secondary" onClick={() => pick(null)}>
                Tous les usages
              </button>
            ) : null}
            <button type="button" className="btn btn-primary" disabled={found === 0} onClick={() => pick(draft)}>
              {found === 0 ? "Aucun PC" : found === 1 ? "Voir le PC" : `Voir les ${found} PC`}
            </button>
          </DialogFooter>
        </WindowBody>
      </Window>
    </>
  );
}
