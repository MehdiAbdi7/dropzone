"use client";

import { useId, useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { ListIcon, PlusIcon } from "@/components/ui/icons";
import { CHOICE_GROUP_LABELS, KIND_LABELS, type ChoiceGroup } from "@/config/catalog";
import type { ProductKind } from "@/types/api";
import { useChoicesQuery, useCreateChoiceListMutation } from "@/features/admin/api/choicesApi";
import { errorMessage } from "@/lib/errors";
import ChoiceListDialog, { listKey } from "./ChoiceListDialog";
import EditDialog from "./products/EditDialog";
import KindPicker from "./KindPicker";
import { HeadButton, PageActions } from "./PageSlots";
import Loading from "./ui/Loading";
import SettingTile from "./ui/SettingTile";

// La page Listes : une carte par liste, le formulaire d'une nouvelle liste, et la fenêtre
// de la liste choisie (ChoiceListDialog).
export default function ChoicesSection() {
  const { data, isLoading, error } = useChoicesQuery();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [createList, createState] = useCreateChoiceListMutation();
  const [name, setName] = useState("");
  const [kinds, setKinds] = useState<ProductKind[]>([]);
  const [multiple, setMultiple] = useState(false);
  const [group, setGroup] = useState<ChoiceGroup | "">("");
  const [creating, setCreating] = useState(false);
  const formId = useId();
  const lists = data?.lists ?? [];
  const usedGroups = new Set(lists.flatMap((list) => (list.group ? [list.group] : [])));
  const missingGroups = (Object.keys(CHOICE_GROUP_LABELS) as ChoiceGroup[]).filter((value) => !usedGroups.has(value));
  const active = lists.find((list) => list.id === selectedId) ?? null;

  async function addList(event: React.FormEvent) {
    event.preventDefault();
    const listName = name.trim();
    if (!listName || kinds.length === 0) return;
    try {
      await createList({ name: listName, kinds, multiple, ...(group ? { group } : {}) }).unwrap();
      setName("");
      setKinds([]);
      setMultiple(false);
      setGroup("");
      setCreating(false);
    } catch {
      // L'erreur RTK Query est affichée sous le formulaire.
    }
  }

  return (
    <section aria-label="Listes d'options" className="space-y-4">
      <PageActions>
        <HeadButton primary icon={PlusIcon} label="Nouvelle liste" short="Nouvelle" onClick={() => setCreating(true)} />
      </PageActions>
      <p className="text-sm text-ink-muted">Renommer une valeur la renomme aussi sur les produits. La supprimer ne change aucun produit.</p>
      {error ? <p className="field-error">{errorMessage(error)}</p> : null}
      {isLoading ? <Loading /> : null}

      {/* Une tuile courte par liste (23/12) : son nom, où elle sert, combien de valeurs. */}
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {lists.map((list) => {
          const values = data?.values[listKey(list)] ?? [];
          return (
            <li key={list.id}>
              <SettingTile
                icon={ListIcon}
                tone={list.kinds.length > 0 ? "blue" : "muted"}
                title={list.name}
                text={list.kinds.length > 0 ? list.kinds.map((kind) => KIND_LABELS[kind]).join(", ") : "Aucune catégorie"}
                value={`${values.length} valeur${values.length > 1 ? "s" : ""}, ${list.multiple ? "plusieurs choix" : "un seul choix"}`}
                onClick={() => setSelectedId(list.id)}
              />
            </li>
          );
        })}
      </ul>

      <EditDialog open={creating} title="Nouvelle liste" size="sm" onClose={() => setCreating(false)}>
        <form id={formId} onSubmit={addList} className="space-y-4">
          <label className="block">
            <span className="label">Nom de la liste</span>
            <input className="input" placeholder="Ex. Fréquence d'écran" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          {missingGroups.length > 0 ? (
            <label className="block">
              <span className="label">Ou restaurer une liste standard</span>
              <select
                className="input"
                value={group}
                onChange={(event) => {
                  const next = event.target.value as ChoiceGroup | "";
                  setGroup(next);
                  if (next) setName(CHOICE_GROUP_LABELS[next]);
                }}
              >
                <option value="">Liste personnalisée</option>
                {missingGroups.map((value) => <option key={value} value={value}>{CHOICE_GROUP_LABELS[value]}</option>)}
              </select>
            </label>
          ) : null}
          <KindPicker value={kinds} onChange={setKinds} label="Visible dans les catégories" />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-5 accent-[var(--blue)]" checked={multiple} onChange={(event) => setMultiple(event.target.checked)} />
            Autoriser plusieurs choix
          </label>
          <DialogFooter>
            {createState.error ? <p className="field-error w-full">{errorMessage(createState.error)}</p> : null}
            <button type="submit" form={formId} className="btn btn-primary" disabled={createState.isLoading || !name.trim() || kinds.length === 0}>
              Créer la liste
            </button>
          </DialogFooter>
        </form>
      </EditDialog>

      {active ? (
        <ChoiceListDialog key={active.id} list={active} values={data?.values[listKey(active)] ?? []} onClose={() => setSelectedId(null)} />
      ) : null}
    </section>
  );
}
