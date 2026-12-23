import { GridIcon } from "@/components/ui/icons";

// La case vide d'un formulaire de reprise : toute la case se touche, avec l'allure d'un vrai bouton au milieu.
export default function ChoosePhone({ onClick, label = "Choisir un produit", className = "" }: { onClick: () => void; label?: string; className?: string }) {
  return (
    <button
      type="button"
      className={`flex min-h-52 cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-line bg-surface-2/60 p-4 hover:border-blue-ink ${className}`}
      onClick={onClick}
    >
      <GridIcon className="size-14 text-blue-ink" />
      <span className="btn btn-primary pointer-events-none">{label}</span>
    </button>
  );
}
