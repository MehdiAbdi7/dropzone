import Link from "next/link";
import type { ComponentType } from "react";
import { CheckIcon } from "@/components/ui/icons";
import type { Tone } from "@/features/admin/ui/tone";

export type TodoItem = {
  label: string;
  hint: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  tone: Tone;
  count: number;
  href?: string;
  onClick?: () => void;
};

// « À faire » (23/12) : une case par geste qui attend, dans l'ordre du travail. En rangée au-dessus du chiffre du jour sur
// ordinateur, en liste ailleurs. Un tube allumé et un nombre, c'est à traiter ; éteinte avec une coche, il n'y a rien. Toutes les cases gardent leur place, même à
// zéro : l'œil sait où regarder.
export default function TodoList({ items }: { items: TodoItem[] }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return (
    <section aria-labelledby="a-faire" className="card card-quiet todo">
      <div className="todo-head">
        <h2 id="a-faire" className="text-base">
          À faire
        </h2>
        <p className="text-sm text-ink-muted">{total === 0 ? "Tout est à jour." : `${total} chose${total > 1 ? "s" : ""} en attente`}</p>
      </div>
      <ul className="todo-rows">
        {items.map(({ label, hint, icon: Icon, tone, count, href, onClick }) => {
          const done = count === 0;
          const content = (
            <>
              {done ? null : <span aria-hidden="true" className="todo-tube neon-tube" />}
              <span className="tone-icon" aria-hidden="true">
                <Icon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="todo-name block font-bold">{label}</span>
                <span className="block truncate text-xs text-ink-muted">{done ? "Rien en attente" : hint}</span>
              </span>
              {done ? <CheckIcon size={20} className="shrink-0 text-ink-muted" /> : <span className="todo-count">{count}</span>}
            </>
          );
          const row = { className: "todo-row", "data-tone": done ? "muted" : tone };
          return (
            <li key={label}>
              {href ? (
                <Link href={href} {...row}>
                  {content}
                </Link>
              ) : (
                <button type="button" onClick={onClick} {...row}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
