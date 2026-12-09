import Link from "next/link";
import type { ReactNode } from "react";
import { errorMessage } from "@/lib/errors";

// Les briques des tableaux de bord par métier (04/12) : un chiffre qui mène à sa page, et un bloc avec une liste.

export function DashboardCard({ title, value, note, href }: { title: string; value: string; note?: string; href: string }) {
  return (
    <Link href={href} className="card block p-3 hover:text-blue-ink sm:p-4">
      <span className="block text-sm text-ink-muted">{title}</span>
      <span className="mt-1 block font-display text-lg font-bold break-words tabular-nums sm:text-2xl">{value}</span>
      {note ? <span className="block text-xs text-ink-muted">{note}</span> : null}
    </Link>
  );
}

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
    <section className="card min-w-0 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg">{title}</h2>
        <Link href={href} className="text-sm font-semibold text-blue-ink hover:underline">
          {linkLabel}
        </Link>
      </div>
      {query.data === undefined ? (
        query.isError ? (
          <p role="alert" className="mt-2 text-sm font-semibold text-red">
            {errorMessage(query.error)}
          </p>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">Chargement…</p>
        )
      ) : items.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">{empty}</p>
      ) : (
        <ul className="mt-1 divide-y divide-line text-sm">{items.map(render)}</ul>
      )}
    </section>
  );
}
