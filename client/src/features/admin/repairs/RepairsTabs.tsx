import CountCard from "../CountCard";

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
      <CountCard label="Nouvelles" hint="À regarder" count={newCount} alert pressed={tab === "new"} onClick={() => onChange("new")} />
      <CountCard label="En cours" hint="Pas encore rendues" count={ongoingCount} pressed={tab === "ongoing"} onClick={() => onChange("ongoing")} />
    </div>
  );
}
