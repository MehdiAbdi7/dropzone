import type { ComponentType, ReactNode } from "react";

// Une liste vide (23/12) : dire ce que c'est, et quoi faire. Une simple phrase grise laissait croire à une page cassée.
export default function EmptyState({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  text?: ReactNode;
  // Le bouton qui aide à en sortir, s'il y en a un.
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden="true">
        <Icon size={28} />
      </span>
      <p className="font-display text-base font-bold">{title}</p>
      {text ? <p className="max-w-sm text-sm text-ink-muted">{text}</p> : null}
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}
