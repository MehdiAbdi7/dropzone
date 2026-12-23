import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import Loading from "@/features/admin/ui/Loading";
import { errorMessage } from "@/lib/errors";

// Les briques des tableaux de bord par métier (04/12) : un bloc avec sa liste, et la ligne de cette liste. Les chiffres sont
// des StatTile (features/admin/ui).

// Le chiffre et sa note tant que la requête n'a pas répondu : « … » pendant le chargement, « ? » si elle a échoué.
export function cardFigures<T>(query: { data?: T; isError: boolean }, value: (data: T) => string, note: (data: T) => string) {
  if (query.data !== undefined) return { value: value(query.data), note: note(query.data) };
  return query.isError ? { value: "?", note: "Ne répond pas, réessayez dans un instant." } : { value: "…", note: "Chargement…" };
}

// Un bloc a toujours quelque chose à dire : chargement, erreur, liste vide en clair, ou la liste.
export function DashboardList<T>({
  title,
  query,
  items,
  empty,
  href,
  linkLabel,
  render,
}: {
  title: string;
  query: { data?: unknown; isError: boolean; error?: unknown };
  items: T[];
  empty: string;
  href: string;
  linkLabel: string;
  render: (item: T) => ReactNode;
}) {
  return (
    <section className="card flex min-w-0 flex-col p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base">
          {title}
          {items.length > 0 ? <span className="ml-2 font-sans text-sm font-bold text-ink-muted tabular-nums">{items.length}</span> : null}
        </h2>
        <Link href={href} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-blue-ink hover:underline">
          {linkLabel}
          <ArrowRightIcon size={14} />
        </Link>
      </div>
      {query.data === undefined ? (
        query.isError ? (
          <p role="alert" className="mt-2 text-sm font-semibold text-red">
            {errorMessage(query.error)}
          </p>
        ) : (
          <Loading />
        )
      ) : items.length === 0 ? (
        <p className="grid flex-1 place-items-center py-6 text-center text-sm text-ink-muted">{empty}</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">{items.map(render)}</ul>
      )}
    </section>
  );
}

// Une ligne : ce que c'est à gauche (le nom, puis un détail), le chiffre qui compte à droite. Toute la ligne se touche.
export function DashboardRow({ href, title, note, value }: { href: string; title: ReactNode; note?: ReactNode; value?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-blue-ink">
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{title}</span>
          {note ? <span className="block truncate text-xs text-ink-muted">{note}</span> : null}
        </span>
        {value ? <span className="shrink-0 text-sm font-bold tabular-nums">{value}</span> : null}
      </Link>
    </li>
  );
}
