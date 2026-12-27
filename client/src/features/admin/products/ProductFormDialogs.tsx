import Link from "next/link";
import BrandName from "@/components/ui/BrandName";
import Field from "@/components/ui/Field";
import type { AdminBrand, AdminMaker, DeviceModel } from "@/features/admin/api/catalogApi";
import CategoryArt from "@/features/categories/CategoryArt";
import type { Category, ProductKind } from "@/types/api";
import CompatibleModelsPicker from "./CompatibleModelsPicker";
import { Row } from "./DeviceSheet";
import ModelPicker from "./ModelPicker";
import type { ProductDraft } from "./productDraft";
import { SectionHeading } from "./FormParts";

// Le contenu des trois fenêtres du formulaire produit. ProductForm garde le brouillon et
// l'ouverture des fenêtres ; ici, chaque partie affiche ses champs et appelle `set` pour les changer.

type SetDraft = (patch: Partial<ProductDraft>) => void;

export function CategoryFields({
  draft,
  categories,
  brands,
  makers,
  kind,
  isDevice,
  onChooseCategory,
  onChooseModel,
  set,
  only,
  onBack,
  highlight = true,
}: {
  draft: ProductDraft;
  categories: Category[];
  // Les marques de la catégorie choisie.
  brands: AdminBrand[];
  // Les marques d'accessoires du type choisi (Anker dans Chargeurs).
  makers: AdminMaker[];
  kind: ProductKind | undefined;
  isDevice: boolean;
  onChooseCategory: (id: number) => void;
  onChooseModel: (model: DeviceModel) => void;
  set: SetDraft;
  // À la création (27/12), une question par écran : la catégorie seule, puis le reste. Sans ce réglage (fenêtre de
  // modification), tout est montré ensemble.
  only?: "category" | "details";
  // L'écran d'avant, à la création : le choix du modèle s'en sert pour le bouton retour.
  onBack?: () => void;
  // Faux tant qu'on n'a pas touché de catégorie dans cette visite : aucune n'est allumée.
  highlight?: boolean;
}) {
  // La marque d'un appareil vient avec son modèle : on ne la demande que si le modèle n'en donne pas.
  // Créé pas à pas (`only`), le rayon manquant d'un appareil se crée tout seul.
  const askBrand = kind === "accessory" || (!only && isDevice && draft.deviceModelId !== null && draft.brandId === null);
  const marks = (title: string, list: { id: number; name: string; logoUrl: string | null }[], value: number | null, none: string, choose: (id: number | null) => void) => (
    <div role="group" aria-label={title} className="lot-line">
      <button type="button" className="chip" aria-pressed={value === null} onClick={() => choose(null)}>
        {none}
      </button>
      {list.map((item) => (
        <button key={item.id} type="button" className="chip" aria-pressed={value === item.id} onClick={() => choose(item.id)}>
          <BrandName name={item.name} url={item.logoUrl} />
        </button>
      ))}
    </div>
  );

  const categoryGrid = (
    <div role="group" aria-label="Catégorie" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {categories.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={highlight && item.id === draft.categoryId}
          onClick={() => onChooseCategory(item.id)}
          className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border bg-surface p-2 text-center text-sm font-semibold leading-tight transition-colors ${highlight && item.id === draft.categoryId ? "border-blue-ink bg-blue-soft text-blue-ink" : "border-line hover:border-blue-ink"}`}
        >
          <span className={`relative block w-full ${only ? "h-24 sm:h-40" : "h-14 sm:h-20"}`}>
            <CategoryArt category={item} className="absolute inset-0" sizes="220px" />
          </span>
          <span className="line-clamp-2 w-full">{item.name}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="choice-panel">
      {only === "details" ? null : only ? (
        <div className="py-3">{categoryGrid}</div>
      ) : (
        <Row label="Catégorie">{categoryGrid}</Row>
      )}
      {only === "category" ? null : (
        <>
          {kind && isDevice ? (
            // Créé pas à pas, le titre de l'écran dit déjà « Quel modèle ? ».
            only ? (
              <div className="py-3">
                <ModelPicker kind={kind} value={draft.deviceModelId} onChange={onChooseModel} browse onBack={onBack} />
              </div>
            ) : (
              <Row label="Modèle">
                <ModelPicker kind={kind} value={draft.deviceModelId} onChange={onChooseModel} />
              </Row>
            )
          ) : null}
          {kind && askBrand ? (
            // Pour un accessoire, la « marque » est son type (Coques, Chargeurs…, 06/11).
            <Row label={kind === "accessory" ? "Type" : "Marque"}>
              {brands.length > 0 ? (
                // Les marques d'accessoires sont rangées par type : changer de type vide la marque.
                marks(kind === "accessory" ? "Type d'accessoire" : "Marque", brands, draft.brandId, kind === "accessory" ? "Sans type" : "Sans marque", (brandId) =>
                  set({ brandId, makerId: brandId !== null && brandId === draft.brandId ? draft.makerId : null }),
                )
              ) : (
                <p className="text-sm text-ink-muted">
                  {kind === "accessory" ? "Aucun type dans cette catégorie." : "Aucune marque dans cette catégorie."}{" "}
                  <Link href={draft.categoryId ? `/admin/catalogue/${draft.categoryId}#marques` : "/admin/catalogue"} className="font-semibold text-blue-ink underline">
                    En ajouter dans le Catalogue
                  </Link>
                </p>
              )}
            </Row>
          ) : null}
          {/* La marque de l'accessoire dans son type : l'étape marque de la Boutique (12/11). */}
          {kind === "accessory" && draft.brandId ? (
            <Row label="Marque">
              {marks("Marque de l'accessoire", makers, draft.makerId, "Sans marque", (makerId) => set({ makerId }))}
              {makers.length === 0 ? (
                <p className="mt-2 text-sm text-ink-muted">
                  Aucune marque dans ce type.{" "}
                  <Link href={`/admin/catalogue/types/${draft.brandId}#marques`} className="font-semibold text-blue-ink underline">
                    En ajouter dans le Catalogue
                  </Link>
                </p>
              ) : null}
            </Row>
          ) : null}
          {kind === "accessory" ? (
            <Row label="Compatibilité">
              {/* Un verre : la fiche suit les téléphones de ses tailles (recalculés à l'enregistrement). */}
              {draft.variants.some((variant) => variant.compatibleModelIds.length > 0) ? (
                <p className="text-sm text-ink-muted">Ce produit suit les téléphones de ses tailles d&apos;écran : règle-les dans chaque variante.</p>
              ) : (
                <>
                  <p className="mb-2 text-sm text-ink-muted">Laisse vide pour un accessoire universel.</p>
                  <CompatibleModelsPicker value={draft.compatibleModelIds} onChange={(ids) => set({ compatibleModelIds: ids })} />
                </>
              )}
            </Row>
          ) : null}
        </>
      )}
    </div>
  );
}

export function InfoFields({ draft, set }: { draft: ProductDraft; set: SetDraft }) {
  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <SectionHeading number="01" title="Présentation" description="Ce nom et cette description apparaîtront sur la boutique." />
      <Field id="name" label="Nom affiché">
        <input id="name" className="input" value={draft.name} onChange={(event) => set({ name: event.target.value })} />
      </Field>
      <Field id="description" label="Description">
        <textarea
          id="description"
          className="input min-h-24"
          rows={5}
          value={draft.description}
          onChange={(event) => set({ description: event.target.value })}
        />
      </Field>
    </section>
  );
}

// `hidden` : une caractéristique qui se règle ailleurs (l'usage d'un PC).
export function SpecsFields({ draft, set, hidden }: { draft: ProductDraft; set: SetDraft; hidden?: string }) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <legend className="sr-only">Caractéristiques du modèle</legend>
      <SectionHeading number="01" title="Caractéristiques techniques" description="Ajoutez une ligne par caractéristique et sa valeur." />
      {draft.specs.map((row, index) => row.key === hidden ? null : (
        <div key={index} className="grid gap-2 rounded-lg border border-line bg-surface-2/50 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
          <input
            aria-label={`Caractéristique ${index + 1}`}
            className="input"
            placeholder="Écran"
            value={row.key}
            onChange={(event) =>
              set({ specs: draft.specs.map((r, i) => (i === index ? { ...r, key: event.target.value } : r)) })
            }
          />
          <input
            aria-label={`Valeur de ${row.key || `la caractéristique ${index + 1}`}`}
            className="input"
            placeholder="6,7 pouces OLED, 120 Hz"
            value={row.value}
            onChange={(event) =>
              set({ specs: draft.specs.map((r, i) => (i === index ? { ...r, value: event.target.value } : r)) })
            }
          />
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => set({ specs: draft.specs.filter((_, i) => i !== index) })}
          >
            Retirer
          </button>
        </div>
      ))}
      <button
        type="button"
        className="text-sm font-semibold text-blue-ink underline"
        onClick={() => set({ specs: [...draft.specs, { key: "", value: "" }] })}
      >
        Ajouter une caractéristique
      </button>
    </fieldset>
  );
}
