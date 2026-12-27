import { pickedUsages, USAGE_TIERS, usageShort, usageSlug } from "./usage";
import { UsageIcon } from "./usageIcons";

// L'identité d'une gamme (27/12, demande de Mehdi) : bronze, argent ou or, sur la bordure et le nom de la gamme, partout. Les
// couleurs sont dans shop-filters.css, par `data-tier`.
// Les usages d'un PC, une pastille chacun, à la couleur de sa gamme. `compact` : le premier mot seul, quand la place est comptée.
export default function UsageBadges({ value, compact = false }: { value: string; compact?: boolean }) {
  return (
    <span className="usage-badges">
      {pickedUsages(value).map(({ label, tier }) => {
        const tierName = USAGE_TIERS.find((one) => one.slug === tier)?.label;
        return (
          <span key={label} className="usage-badge" data-tier={tier ?? undefined}>
            <UsageIcon slug={usageSlug(label)} size={13} />
            {compact ? usageShort(label) : label}
            {tier ? (
              <>
                <span className="usage-badge-tier">{tierName}</span>
              </>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}
