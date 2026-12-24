import { CloseIcon } from "@/components/ui/icons";

// La croix d'un filtre choisi (24/12) : elle l'enlève directement, sans ouvrir sa liste.
export default function RemoveFilter({ label, onRemove }: { label: string; onRemove: () => void }) {
  const text = `Enlever le filtre ${label}`;
  return (
    <button type="button" className="filter-remove" aria-label={text} title={text} onClick={onRemove}>
      <CloseIcon size={16} />
    </button>
  );
}
