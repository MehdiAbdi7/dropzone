import type { ReactNode } from "react";
import { USAGE_TIERS, usageLines, usageSlug } from "./usage";
import type { UsageText } from "./usageApi";
import { UsageIcon } from "./usageIcons";

// Un usage expliqué : pour qui, ce qu'il fait tourner, quoi viser, puis ses trois gammes. `tier` : la gamme du PC regardé,
// mise en avant. `tierAction` : ce qui se place au bout de la ligne d'une gamme.
export default function UsageCard({ usage, tier, tierAction, children }: { usage: UsageText; tier?: string | null; tierAction?: (slug: string) => ReactNode; children?: ReactNode }) {
  const slug = usageSlug(usage.label);
  const lines = usageLines(usage.description);
  const isTier = (title: string | null) => USAGE_TIERS.some((one) => one.label === title);
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2 p-4">
      <h3 className="flex items-center gap-2.5 text-base">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-blue text-on-brand">
          <UsageIcon slug={slug} size={18} />
        </span>
        {usage.label}
      </h3>
      <dl className="space-y-1.5 text-sm">
        {lines.filter((line) => !isTier(line.title)).map((line) => (
          <div key={line.text}>
            {line.title ? <dt className="text-xs font-semibold text-blue-ink">{line.title}</dt> : null}
            <dd>{line.text}</dd>
          </div>
        ))}
      </dl>
      {tier ? children : null}
      <dl className="space-y-1.5 text-sm">
        {USAGE_TIERS.map((one) => {
          const line = lines.find((candidate) => candidate.title === one.label);
          if (!line) return null;
          const mine = tier === one.slug;
          return (
            <div key={one.slug} data-tier={one.slug} className={`rounded-lg border p-2.5 ${mine ? "border-(--tier) bg-(--tier)/15" : "border-(--tier)/35 bg-surface"}`}>
              <dt className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="tier-name">
                  {one.label}
                  {mine && !tierAction ? " : ce PC" : ""}
                </span>
                {tierAction?.(one.slug)}
              </dt>
              <dd className="mt-0.5 text-ink-muted">{line.text}</dd>
            </div>
          );
        })}
      </dl>
      {tier ? null : children}
    </li>
  );
}
