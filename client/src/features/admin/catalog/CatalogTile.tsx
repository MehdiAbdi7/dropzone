import Link from "next/link";
import type { ReactNode } from "react";

// Une tuile du Rangement : une catégorie ou une marque. Le stock se lit sur la page « Stock ». Avec `href`, toute la tuile est un lien.
export default function CatalogTile({
  href,
  title,
  subtitle,
  icon,
}: {
  href?: string;
  title: string;
  subtitle: string;
  icon?: ReactNode;
}) {
  const body = (
    <>
      {icon ? <div className="flex h-9 items-center">{icon}</div> : null}
      <h2 className="text-lg">{title}</h2>
      <p className="text-sm text-ink-muted">{subtitle}</p>
    </>
  );
  const className = "card flex h-full flex-col gap-2 p-4";
  if (!href) {
    return <div className={className}>{body}</div>;
  }
  return (
    <Link href={href} className={`${className} transition-[border-color,box-shadow] hover:border-blue-ink hover:shadow-[var(--shadow)]`}>
      {body}
    </Link>
  );
}

// La tuile en pointillés qui ajoute quelque chose (« + Nouvelle catégorie »).
export function AddTile({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-32 flex-col justify-center gap-3 rounded-xl border-2 border-dashed border-line p-4">{children}</div>;
}
