import Link from "next/link";
import { PlusIcon } from "@/components/ui/icons";
import { useModelsQuery } from "@/features/admin/api/catalogApi";
import { modelsWithoutSheet, newSheetHref, type Shelf } from "./sheetless";

// Sous la liste, « Dispo » éteint : toucher un modèle ouvre la création de sa fiche.
export default function ModelsWithoutSheet({ shelf }: { shelf: Shelf }) {
  const { data = [] } = useModelsQuery();
  const models = modelsWithoutSheet(data, shelf);
  if (models.length === 0) return null;
  return (
    <section className="space-y-2" aria-label="Modèles sans fiche">
      <h3 className="font-bold">
        Modèles sans fiche <span className="text-muted">({models.length})</span>
      </h3>
      <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 sm:grid-cols-[repeat(4,minmax(0,1fr))] xl:grid-cols-[repeat(6,minmax(0,1fr))]">
        {models.map((model) => (
          <li key={model.id} className="flex">
            <Link href={newSheetHref(model)} className="btn btn-secondary w-full justify-between gap-2 text-left">
              <span className="min-w-0 whitespace-normal">{model.name}</span>
              <PlusIcon size={16} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
