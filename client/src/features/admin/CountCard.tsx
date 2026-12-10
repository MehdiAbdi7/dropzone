// Une grande carte par liste (10/12, demande de Mehdi : les petits onglets se voyaient mal) : le nombre se lit de loin,
// en rouge s'il y a quelque chose à faire, et la liste affichée est entourée de bleu. Réparations et Reprises.
export default function CountCard({
  label,
  hint,
  count,
  alert,
  pressed,
  onClick,
}: {
  label: string;
  hint: string;
  count: number | undefined;
  alert?: boolean;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border-2 p-3 text-left ${pressed ? "border-blue bg-blue-soft" : "border-line bg-surface hover:bg-surface-2"}`}
    >
      <span className={`font-display text-3xl font-bold tabular-nums ${alert && count ? "text-red" : "text-blue-ink"}`}>{count ?? "·"}</span>
      <span className="min-w-0">
        <span className="block truncate font-display font-bold">{label}</span>
        <span className="block truncate text-xs text-ink-muted">{hint}</span>
      </span>
    </button>
  );
}
