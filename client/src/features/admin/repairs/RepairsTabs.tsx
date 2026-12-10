// Les deux onglets de la liste des réparations, comme « Nouvelles » et « En cours » des commandes : « Nouvelles »,
// les appareils juste reçus que le technicien n'a pas encore regardés (leur nombre ressort en rouge), et « En cours »,
// toutes les autres fiches pas encore rendues. Une fiche rendue quitte la liste : elle est dans l'Historique.
export type RepairsTab = "new" | "ongoing";

export default function RepairsTabs({
  tab,
  onChange,
  newCount,
  ongoingCount,
}: {
  tab: RepairsTab;
  onChange: (tab: RepairsTab) => void;
  // undefined = pas encore reçu : le nombre n'est pas affiché.
  newCount: number | undefined;
  ongoingCount: number | undefined;
}) {
  return (
    <div role="group" aria-label="Réparations à voir" className="grid grid-cols-2 gap-3">
      <TabCard label="Nouvelles" hint="À regarder" count={newCount} alert pressed={tab === "new"} onClick={() => onChange("new")} />
      <TabCard label="En cours" hint="Pas encore rendues" count={ongoingCount} pressed={tab === "ongoing"} onClick={() => onChange("ongoing")} />
    </div>
  );
}

// Une grande carte par liste (10/12, demande de Mehdi : les petits onglets se voyaient mal) : le nombre se lit de loin,
// en rouge s'il y a des appareils à regarder, et la liste affichée est entourée de bleu.
function TabCard({ label, hint, count, alert, pressed, onClick }: { label: string; hint: string; count: number | undefined; alert?: boolean; pressed: boolean; onClick: () => void }) {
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
