import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import type { Tone } from "./tone";

// Un chiffre et ce qu'il veut dire (23/12) : une icône teintée, le nom, le chiffre en grand, une note. La même tuile sur le
// tableau de bord, les livraisons et l'accueil de chaque métier. Avec `href` ou `onClick`, elle mène au détail.
export default function StatTile({
  icon: Icon,
  tone = "blue",
  label,
  value,
  note,
  href,
  onClick,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  tone?: Tone;
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className="tone-icon" data-tone={tone} aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink-muted">{label}</span>
        <span className="stat-value">{value}</span>
        {note ? <span className="block text-xs text-ink-muted">{note}</span> : null}
      </span>
    </>
  );
  if (href) {
    return (
      <Link href={href} className="card stat-tile">
        {content}
      </Link>
    );
  }
  return onClick ? (
    <button type="button" className="card stat-tile" onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className="card stat-tile">{content}</div>
  );
}
