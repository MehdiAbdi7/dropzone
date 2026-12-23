// Vert : rempli. Rouge : reste à faire. Gris : facultatif, rien n'attend.
export default function Dot({ done, optional = false }: { done: boolean; optional?: boolean }) {
  return <span aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full ${done ? "bg-emerald-500" : optional ? "bg-ink-muted/40" : "bg-red"}`} />;
}
