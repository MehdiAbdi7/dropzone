import type { ComponentType, ReactNode } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { Tone } from "./tone";

// Un réglage derrière un bouton (23/12) : son icône, son nom, à quoi il sert, et surtout sa valeur actuelle, pour la lire
// sans ouvrir la fenêtre. Réglages, Mon compte et les listes d'options ont la même tuile.
export default function SettingTile({
  icon: Icon,
  tone = "blue",
  title,
  text,
  value,
  disabled,
  onClick,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  tone?: Tone;
  title: string;
  text?: ReactNode;
  value?: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="card setting-tile" disabled={disabled} onClick={onClick}>
      <span className="tone-icon" data-tone={tone} aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="admin-title block font-display text-base font-bold">{title}</span>
        {text ? <span className="block text-sm text-ink-muted">{text}</span> : null}
        {value ? <span className="block truncate text-sm font-semibold">{value}</span> : null}
      </span>
      <ChevronDownIcon size={18} className="shrink-0 -rotate-90 text-ink-muted" />
    </button>
  );
}
