import type { ComponentType } from "react";
import { CameraIcon, PlugIcon, ScreenIcon, WrenchIcon, ZapIcon } from "@/components/ui/icons";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import type { PartCategoryRow, PartRow } from "@/features/admin/api/partsApi";
import { repairCapabilities } from "@/features/admin/repairs/repairsView";
import PartRowLine, { PART_COLUMNS } from "./PartRowLine";
import { byCategory, modelsLine } from "./partsView";

// Les catégories portent le nom que le magasin leur donne : l'icône se devine, sinon c'est la clé de l'atelier.
const ICONS: [RegExp, ComponentType<{ size?: number }>][] = [
  [/batterie/i, ZapIcon],
  [/afficheur|[ée]cran|dalle|lcd|oled/i, ScreenIcon],
  [/cam[ée]ra|objectif/i, CameraIcon],
  [/charge|connecteur|nappe/i, PlugIcon],
];
const iconOf = (name: string) => ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? WrenchIcon;

// Les pièces en tableaux, un par catégorie, comme la liste de « Produits et stock » : la même pour la liste et pour le parcours
// par appareil.
export default function PartGroups({ parts, categories, modelLabels }: { parts: PartRow[]; categories: PartCategoryRow[]; modelLabels: Map<number, string> }) {
  const caps = repairCapabilities(useAdminRole());
  return byCategory(parts, categories).map((group) => (
    <section key={group.id} className="card overflow-hidden rounded-xl">
      <div className={`${PART_COLUMNS} border-b border-line bg-surface-2/60 px-4 py-2 text-xs font-bold tracking-wide text-ink-muted uppercase xl:grid`}>
        <h2 className="text-xs tracking-wide text-ink xl:col-span-2">
          {group.name} <span className="text-ink-muted">{group.parts.length}</span>
        </h2>
        <span className="hidden text-right xl:block">Vente</span>
        {caps.seesPartCost ? <span className="hidden text-right xl:block">Achat</span> : null}
      </div>
      <ul className="divide-y divide-line">
        {group.parts.map((part) => (
          <PartRowLine key={part.id} part={part} icon={iconOf(group.name)} models={modelsLine(part.modelIds, modelLabels)} />
        ))}
      </ul>
    </section>
  ));
}
