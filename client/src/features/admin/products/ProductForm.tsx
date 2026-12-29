"use client";

import { pickedUsages, usagesValue, type PickedUsage } from "@/features/shop/usage";
import UsageChooser from "./UsageChooser";
import ConditionBadge, { ConditionDot } from "@/features/admin/ui/ConditionBadge";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useState, type FormEvent, type ReactNode } from "react";
import { ClipboardCheckIcon, DocumentIcon, GridIcon, LaptopIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import { CONDITION_LABELS, SPEC_SUGGESTIONS } from "@/config/catalog";
import { useBrandsQuery, useCreateBrandMutation, useCategoriesQuery, useMakersQuery, useModelsQuery, type DeviceModel } from "@/features/admin/api/catalogApi";
import { useModelColorsQuery } from "@/features/admin/api/colorsApi";
import { colorRows, colorsSummary } from "@/features/admin/catalog/modelCard";
import {
  useCreateProductMutation,
  useGiftOptionsQuery,
  useUploadImageMutation,
  useUpdateProductMutation,
  useLazyAdminProductQuery,
  type VariantArrivalResult,
} from "@/features/admin/api/productsApi";
import { useAnnounceBackStep } from "../BackStepContext";
import { usePalette } from "../usePalette";
import { discardDraft, useDraft } from "@/lib/useStoredState";
import EditDialog from "./EditDialog";
import DocumentButtons from "@/features/admin/documents/DocumentButtons";
import { labelChoices } from "./variantLabels";
import Breadcrumb, { type Crumb } from "@/features/shop/Breadcrumb";
import { SheetList, SheetTile } from "./FormParts";
import { CategoryFields, InfoFields, SpecsFields } from "./ProductFormDialogs";
import {
  asSaved,
  draftFromProduct,
  bodyFromDraft,
  emptyVariant,
  withCondition,
  fillMissingWarranties, withKnownCosts,
  invalidWarranty,
  isDeviceKind,
  boxesToChoose,
  missingPartOrigins,
  unitDraft,
  type ProductDraft,
  type VariantDraft,
} from "./productDraft";
import type { ProductKind } from "@/types/api";
import ModelColorsPanel from "./ModelColorsPanel";
import SaveBar, { WindowFooter } from "./SaveBar";
import VariantStatusPicker from "./VariantStatusPicker";
import { selectionTrail } from "./productTrail";
import AccessorySheet from "../accessory/AccessorySheet";
import AccessoryWindow from "../accessory/AccessoryWindow";
import { accessoryProblems, versionLabel } from "../accessory/accessoryRules";
import { axesOf } from "../accessory/accessoryVersions";
import { withoutLostModels } from "../accessory/modelGroups";
import VariantEditor from "./VariantEditor";
import DeviceEditor from "./DeviceEditor";
import ConditionSwitch from "./ConditionSwitch";
import LotCreator from "./LotCreator";
import VariantGroupPanel from "./VariantList";
import { groupState, groupStatus, optionsWithoutColor, variantGroups } from "./variantGroups";
import { CanEdit, useCanEdit } from "@/features/admin/ReadOnly";

// Le formulaire produit, rempli dans l'ordre où le vendeur pense :
// la catégorie, le modèle, les caractéristiques, puis chaque variante.
// Un état React unique plutôt que React Hook Form : presque tous les champs sont
// des listes à cocher maison, pas des <input> que RHF sait brancher seul.
// La page tient sur un écran (05/12) : des lignes qui ouvrent chacune leur fenêtre.
// Ce fichier garde l'état et l'envoi ; l'affichage est découpé : FormParts (lignes),
// ProductFormDialogs (champs des fenêtres), VariantList, VariantEditor et SaveBar.
// Les lignes d'un accessoire sont dans ../accessory/AccessorySheet, avec un seul « Enregistrer » en bas.
export default function ProductForm({
  productId,
  initial,
  ownReferences = [],
  onSaved,
  photos,
  initialList,
  initialVariant,
  initialVariantKey,
  initialLot,
  variantOnly = false,
  onDone,
  onExisting,
  part,
  trail,
}: {
  productId?: number;
  // Les photos d'un produit existant (la page les gère avec ImageManager) : la tuile et le contenu de sa fenêtre.
  // Sans elles (création), la fenêtre Photos choisit la photo principale envoyée à la création.
  photos?: { count: number; cover: string | null; panel: ReactNode };
  // La liste à ouvrir d'office (24/11) : le lien « + Ajouter un appareil » du Catalogue arrive avec `?liste=neuf`.
  initialList?: "new" | "used";
  // La variante à ouvrir d'office (20/12) : une ligne du stock touchée sur la page Produits arrive avec `?variante=<id>`.
  initialVariant?: number;
  // La même chose par la clé du brouillon : une variante pas encore enregistrée (ajout depuis le Stock).
  initialVariantKey?: string;
  // « + Neuf scellé » ou « + Occasion » depuis la page Produits : la fenêtre « Ajouter au stock » s'ouvre d'office.
  initialLot?: "new" | "refurbished";
  // Seulement la fenêtre de cette variante (20/12), ouverte par-dessus la page Produits : ni chemin ni tuiles derrière.
  // `onDone` : la fenêtre s'est fermée (annulée ou enregistrée), la page Produits reprend la main.
  variantOnly?: boolean;
  onDone?: () => void;
  // Le modèle choisi à la création a déjà sa fiche : la page y ajoute au lieu d'en créer une deuxième.
  onExisting?: (productId: number) => void;
  // Le côté de la fiche montré (20/12) : « vitrine » (photos, nom, description, caractéristiques, couleurs) ou « stock »
  // (les variantes : création depuis l'onglet Stock). Sans lui, tout.
  part?: "vitrine" | "stock";
  // Le chemin de la fiche (24/11, modification) : Catalogue › catégorie › marque › série › modèle, en liens. À la
  // création, il se construit d'après le choix en cours.
  trail?: Crumb[];
  initial: ProductDraft;
  ownReferences?: string[];
  // Après une modification, la page relit le produit et recrée le formulaire
  // (les nouvelles variantes ont alors leur id) : le message vit dans la page.
  onSaved?: () => void;
}) {
  const router = useRouter();
  // En consultation, la fiche se lit : les listes s'ouvrent, le contenu des autres fenêtres est neutralisé.
  const canEdit = useCanEdit();
  // Une fiche en cours de création se retrouve (10/12), une par modèle d'où on vient. La photo, un fichier, ne se garde
  // pas. Une fiche existante repart de ce que l'API a.
  const draftKey = productId ? null : `produit:${initial.categoryId}-${initial.brandId}-${initial.deviceModelId}`;
  const [draft, setDraft] = useDraft(draftKey, initial);
  // Un produit existant s'enregistre fenêtre par fenêtre (23/11) : `saved` est ce que l'API a reçu. Fermer une
  // fenêtre sans enregistrer y revient ; « Enregistrer » envoie la fiche telle qu'elle est, puis ferme.
  const isEdit = Boolean(productId);
  const [saved, setSaved] = useState(initial);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  // La variante dont on confirme le retrait (modification) : retirer une variante l'enlève tout de suite de l'API.
  const [removing, setRemoving] = useState(false);
  const [missingOrigins, setMissingOrigins] = useState<string[]>([]);
  // Les références des affaires importées dont la boîte n'est pas encore choisie.
  const [missingBoxes, setMissingBoxes] = useState<string[]>([]);
  // Les références des variantes dont la garantie sort de 1 à 36 mois.
  const [badWarranties, setBadWarranties] = useState<string[]>([]);
  const [coverPhoto, setCoverPhoto] = useState<File | null>(null);
  const { data: categories = [] } = useCategoriesQuery();
  const { data: allBrands = [] } = useBrandsQuery();
  const { data: allMakers = [] } = useMakersQuery();
  const { data: giftOptionsAll = [] } = useGiftOptionsQuery();
  const { data: models = [] } = useModelsQuery();
  const palette = usePalette();
  // La fenêtre ouverte : une partie de la fiche, ou une variante ("variant:<clé>").
  const startVariant = initial.variants.find((variant) => (initialVariantKey ? variant.key === initialVariantKey : initialVariant !== undefined && variant.id === initialVariant));
  const [open, setOpen] = useState<string | null>(startVariant ? `variant:${startVariant.key}` : null);
  // Le premier pas de la création (24/11, demande de Mehdi : la catégorie et le modèle se choisissent AVANT la fiche).
  // Déjà fait quand on arrive depuis la carte d'un modèle ou la page d'un type (catégorie et modèle, ou type, remplis) ;
  // une fiche existante n'y repasse pas.
  const [started, setStarted] = useState(isEdit || Boolean(initial.categoryId && (initial.deviceModelId || initial.brandId)));
  // Une question par écran (27/12) : la catégorie, puis le modèle (ou le type d'un accessoire). La catégorie se demande
  // toujours, même avec une saisie retrouvée (elle y est déjà allumée), sauf si on arrive avec un modèle (Vitrine).
  const [asking, setAsking] = useState<"category" | "details">(initial.deviceModelId ? "details" : "category");
  // À la création, le bouton retour de la barre du haut recule d'un écran (ce qui est déjà rempli est gardé).
  const backToChoice = useCallback(() => setStarted(false), []);
  const backToCategory = useCallback(() => setAsking("category"), []);
  // La liste ouverte, Neuf scellé ou Occasion (24/11) : une fenêtre à part, qui reste ouverte derrière la fenêtre d'une
  // variante (on en ouvre une depuis la liste, on ferme, on revient à la liste).
  const [listOpen, setListOpen] = useState<"new" | "used" | "colors" | null>(
    initialList ?? (startVariant && !variantOnly ? (startVariant.condition === "new" ? "new" : "used") : null),
  );
  const showVitrine = part !== "stock";
  const showStock = part !== "vitrine";
  // Des appareils : la fenêtre « Ajouter au stock » (27/12), qui crée une variante par couleur comptée.
  const [lot, setLot] = useState<{ condition: "new" | "refurbished"; color?: string } | null>(
    initialLot ? { condition: initialLot } : !productId && initial.deviceModelId && initial.brandId ? { condition: "new" } : null,
  );
  // Les appareils qu'on vient d'ajouter : leurs étiquettes à imprimer tout de suite.
  const [added, setAdded] = useState<VariantDraft[] | null>(null);
  // Le produit qu'on vient de créer : une fois les étiquettes vues, on le montre dans le stock.
  const [created, setCreated] = useState<{ name: string; href: string } | null>(null);
  const [fetchProduct] = useLazyAdminProductQuery();
  // Seule, la fenêtre de la variante (ou de l'ajout) rend la main dès qu'elle se ferme.
  useEffect(() => {
    if (variantOnly && open === null && lot === null && added === null) onDone?.();
  }, [variantOnly, open, lot, added, onDone]);
  // Une erreur du formulaire lui-même au moment d'envoyer (pas une réponse de l'API).
  const [sendError, setSendError] = useState<string | null>(null);
  const [createProduct, createState] = useCreateProductMutation();
  const [createBrand, brandState] = useCreateBrandMutation();
  // La catégorie ne s'allume qu'une fois touchée (27/12) : une saisie retrouvée présélectionnait « Smartphones ».
  const [picked, setPicked] = useState(false);
  const [uploadImage, uploadState] = useUploadImageMutation();
  const [updateProduct, updateState] = useUpdateProductMutation();
  const { error } = productId ? updateState : createState;
  const isLoading = productId ? updateState.isLoading : createState.isLoading || uploadState.isLoading;

  const category = categories.find((item) => item.id === draft.categoryId);
  const kind = category?.kind;
  const isDevice = isDeviceKind(kind);
  const accessory = kind === "accessory";
  const brands = allBrands.filter((brand) => brand.categoryId === draft.categoryId);
  // Les marques du type choisi (accessoires) : Anker dans Chargeurs.
  const makers = allMakers.filter((maker) => maker.typeId === draft.brandId);
  // Un produit ne s'offre pas lui-même.
  const giftOptions = giftOptionsAll.filter((option) => !ownReferences.includes(option.reference));

  const set = (patch: Partial<ProductDraft>) => setDraft((current) => ({ ...current, ...patch }));

  // Dès que la sorte de la catégorie est connue (un clic sur une catégorie, ou une fiche
  // préremplie depuis le Catalogue une fois les catégories chargées), les garanties encore
  // vides reçoivent celle de DropZone. La même chose sur ce qui est enregistré : ce remplissage
  // n'est pas une modification à enregistrer.
  const [warrantyKind, setWarrantyKind] = useState<ProductKind | undefined>(undefined);
  if (kind !== warrantyKind) {
    setWarrantyKind(kind);
    if (kind) setSaved((current) => fillMissingWarranties(current, kind));
  }

  // Le code tapé, la fiche est relue avec les prix d'achat : on les reprend, saisie en cours comprise.
  const costs = initial.variants.map((variant) => variant.purchasePrice).join();
  const [seenCosts, setSeenCosts] = useState(costs);
  if (costs !== seenCosts) {
    setSeenCosts(costs);
    setSaved((current) => withKnownCosts(current, initial));
  }

  // La saisie, elle, se complète après l'affichage : à la création elle vit dans un magasin partagé (useDraft), que React
  // interdit de modifier pendant qu'un composant s'affiche. « Layout » : avant que l'écran soit peint. Les deux
  // fonctions ne remplissent que le vide, les relancer ne change rien.
  useLayoutEffect(() => {
    if (warrantyKind) setDraft((current) => fillMissingWarranties(current, warrantyKind));
  }, [warrantyKind, setDraft]);
  useLayoutEffect(() => {
    setDraft((current) => withKnownCosts(current, initial));
    // `initial` est un nouvel objet à chaque lecture : seuls ses prix d'achat comptent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seenCosts, setDraft]);

  function chooseCategory(id: number) {
    const next = categories.find((item) => item.id === id);
    setPicked(true);
    const device = isDeviceKind(next?.kind);
    // Un modèle ne suit que vers sa sorte (27/12) : un iPhone resté « choisi » chez les PC faisait revenir la marque et « Continuer ».
    const model = models.find((item) => item.id === draft.deviceModelId);
    const keepModel = device && (!model || model.kind === next?.kind);
    set({
      categoryId: id,
      deviceModelId: keepModel ? draft.deviceModelId : null,
      // Le nom venu d'un modèle part avec lui.
      name: !keepModel && draft.name === model?.name ? "" : draft.name,
      // Les marques sont rangées par catégorie : en changer vide la marque.
      brandId: id === draft.categoryId ? draft.brandId : null,
      makerId: id === draft.categoryId ? draft.makerId : null,
      compatibleModelIds: next?.kind === "accessory" ? draft.compatibleModelIds : [],
      // Les caractéristiques habituelles de cette sorte, à compléter.
      specs:
        draft.specs.length > 0 || !next
          ? draft.specs
          : SPEC_SUGGESTIONS[next.kind].map((key) => ({ key, value: "" })),
      // La garantie suit au rendu suivant (fillMissingWarranties, plus haut).
      variants: device ? draft.variants : draft.variants.map((variant) => ({ ...variant, condition: "new" as const })),
    });
  }

  // Choisir « Galaxy S24 Ultra » choisit la marque dont le fabricant est « Samsung », puis ouvre la fenêtre d'ajout.
  function chooseModel(model: DeviceModel) {
    // Pas seulement « pas encore commencé » : une saisie retrouvée l'est déjà, et le clic n'ouvrait plus rien.
    const creating = !isEdit && (!started || isDevice);
    if (creating && model.productId && onExisting) {
      onExisting(model.productId);
      return;
    }
    const maker = brands.find((brand) => brand.makerName === model.brand);
    // Un nom venu de l'ancien modèle suit le nouveau ; un nom écrit à la main reste.
    const previous = models.find((item) => item.id === draft.deviceModelId)?.name;
    set({ deviceModelId: model.id, name: !draft.name || draft.name === previous ? model.name : draft.name, brandId: maker?.id ?? null });
    // La fenêtre s'ouvre même sans rayon à ce nom dans la catégorie : il est créé à l'enregistrement (addLot).
    if (creating) setLot({ condition: "new" });
  }

  // La fenêtre d'ajout se ferme sans rien créer. Venu avec un modèle (Vitrine), on y retourne.
  function closeLot() {
    setLot(null);
    if (!productId && !variantOnly && initial.deviceModelId) router.back();
  }

  // Rien ne part tant qu'une pièce changée n'a pas son origine (pas de valeur par défaut), qu'une affaire importée
  // n'a pas sa boîte (« Non précisée, à corriger ») ou qu'une garantie sort de 1 à 36 mois (l'API la refuserait).
  function blocked(next: ProductDraft): boolean {
    const missing = [...new Set(next.variants.flatMap((variant) => missingPartOrigins(variant)))];
    const openKey = open?.startsWith("variant:") ? open.slice("variant:".length) : null;
    const boxes = boxesToChoose(next.variants, productId ? saved.variants : [], openKey);
    const warranties = next.variants.filter(invalidWarranty).map((variant) => variant.reference);
    setMissingOrigins(missing);
    setMissingBoxes(boxes);
    setBadWarranties(warranties);
    return missing.length > 0 || boxes.length > 0 || warranties.length > 0;
  }

  // Modification : la fiche part entière (la route n'a qu'une forme). Pour un appareil, seule la fenêtre ouverte a changé.
  async function save(next: ProductDraft) {
    setSendError(null);
    if (!productId || blocked(next)) return;
    try {
      await updateProduct({ id: productId, body: bodyFromDraft(next) }).unwrap();
      const sent = asSaved(next);
      setDraft(sent);
      setSaved(sent);
      setRemoving(false);
      setOpen(null);
      onSaved?.();
    } catch (caught) {
      // Une erreur de l'API s'affiche dans la fenêtre, au-dessus du bouton (updateState.error). Une autre (le formulaire
      // lui-même a planté avant l'envoi) était avalée : « Enregistrer » ne faisait rien, sans un mot (29/11).
      if (!(caught as { status?: unknown } | null)?.status) {
        setSendError("Le formulaire n'a pas pu préparer l'envoi. Rien n'a été enregistré : préviens Claude ou Mehdi.");
      }
    }
  }

  // Un arrivage de neuf est parti tout de suite à l'API (27/11) : le stock et le prix d'achat moyen de la variante ont changé
  // là-bas. La fiche les reprend dans ses champs ET dans ce qu'elle croit enregistré : sinon fermer la fenêtre rendrait
  // l'ancien stock, et « Enregistrer » le renverrait par-dessus l'arrivage.
  function applyArrival(key: string, result: VariantArrivalResult) {
    const update = (current: ProductDraft): ProductDraft => ({
      ...current,
      variants: current.variants.map((variant) =>
        variant.key === key
          ? { ...variant, stock: String(result.stock), loadedStock: result.stock, purchasePrice: result.purchasePrice === null ? "" : String(result.purchasePrice) }
          : variant,
      ),
    });
    setDraft(update);
    setSaved(update);
  }

  // Retirer une version d'un accessoire depuis sa fenêtre : sur le brouillon seul, et la compatibilité suit.
  function removeAccessoryVersion(key: string) {
    const variants = draft.variants.filter((variant) => variant.key !== key);
    set({ variants, compatibleModelIds: withoutLostModels(draft.compatibleModelIds, models, draft.variants, variants) });
    setRemoving(false);
    setOpen(null);
  }

  // Une variante pas encore enregistrée disparaît simplement ; une variante enregistrée demande confirmation, puis elle
  // est retirée de l'API tout de suite (les commandes passées gardent leur copie).
  function removeDevice(variant: VariantDraft) {
    if (isEdit && variant.id) {
      setRemoving(true);
      return;
    }
    set({ variants: draft.variants.filter((v) => v.key !== variant.key) });
    setOpen(null);
  }

  // Fermer une fenêtre sans enregistrer : en modification, on revient à ce que l'API a reçu. Pas pour un accessoire :
  // ses fenêtres ne s'enregistrent pas seules, y revenir effacerait tout le tableau des versions.
  function closeWindow() {
    if (isEdit && !accessory) {
      setDraft(saved);
      setMissingOrigins([]);
      setMissingBoxes([]);
      setBadWarranties([]);
      updateState.reset();
      setSendError(null);
    }
    setRemoving(false);
    setOpen(null);
  }

  async function onSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (accessory && (!canEdit || accessoryProblems(draft).length > 0)) return;
    // Un nombre laissé vide dans le tableau d'un accessoire veut dire zéro.
    const sent = accessory ? { ...draft, variants: draft.variants.map((variant) => ({ ...variant, stock: variant.stock || "0" })) } : draft;
    if (isEdit) {
      if (accessory && dirty) await save(sent);
      return;
    }
    if (blocked(draft)) return;
    try {
      const created = await createProduct(bodyFromDraft(sent)).unwrap();
      if (draftKey) discardDraft(draftKey);
      if (coverPhoto) {
        try {
          await uploadImage({ id: created.id, file: coverPhoto }).unwrap();
        } catch {
          router.push(`/admin/produits/${created.id}?cree=1&photoErreur=1&retour=%2Fadmin%2Fproduits`);
          return;
        }
      }
      // Créé depuis le Stock : le retour de la fiche y ramène (20/12), pas à la Vitrine.
      router.push(`/admin/produits/${created.id}?cree=1&retour=%2Fadmin%2Fproduits`);
    } catch {
      // Les erreurs s'affichent au-dessus du bouton.
    }
  }

  // Le pied de chaque fenêtre en modification : ce qui bloque, l'erreur de l'API, Annuler et Enregistrer.
  // Avec ce pied, la croix veut dire « Annuler ». Sans lui, la fenêtre a le bouton « Terminé » commun (EditDialog).
  const hasFooter = isEdit && !accessory && canEdit;
  const footer = (extra?: ReactNode) =>
    isEdit && !accessory ? (
      <WindowFooter
        missingOrigins={missingOrigins}
        missingBoxes={missingBoxes}
        badWarranties={badWarranties}
        error={sendError ? { data: { error: { message: sendError } } } : updateState.error}
        isLoading={updateState.isLoading}
        canSave={dirty}
        onCancel={closeWindow}
        onSave={() => save(draft)}
      >
        {extra}
      </WindowFooter>
    ) : extra && canEdit ? (
      <div className="border-t border-line pt-4">{extra}</div>
    ) : null;

  // Les noms lisibles du résumé : la catégorie, le modèle et la marque choisis.
  const modelName = models.find((model) => model.id === draft.deviceModelId)?.name ?? null;
  const brandName = brands.find((brand) => brand.id === draft.brandId)?.name ?? null;
  const makerName = makers.find((maker) => maker.id === draft.makerId)?.name ?? null;
  const choiceDone = Boolean(category && (!isDevice || draft.deviceModelId));
  // L'usage d'un PC a sa tuile (27/12) : il n'est pas compté ni retapé avec les autres caractéristiques.
  const filledSpecs = draft.specs.filter((row) => row.key.trim() && row.value.trim() && !(kind === "laptop" && row.key === "Usage"));
  const uses = pickedUsages(draft.specs.find((row) => row.key === "Usage")?.value);
  const usages = uses.map((usage) => usage.label);
  const setTiers = (next: PickedUsage[]) => {
    const others = draft.specs.filter((row) => row.key !== "Usage");
    set({ specs: next.length > 0 ? [...others, { key: "Usage", value: usagesValue(next) }] : others });
  };
  const openVariant = typeof open === "string" && open.startsWith("variant:") ? open.slice("variant:".length) : null;
  const editedVariant = draft.variants.find((variant) => variant.key === openVariant);
  // Le numéro dans sa propre liste (Neuf scellé ou Occasion) : « Occasion n° 2 », pas « Variante 7 ».
  const groupIndex = editedVariant
    ? draft.variants.filter((variant) => variant.condition === editedVariant.condition).findIndex((variant) => variant.key === editedVariant.key)
    : -1;

  const { fresh, used } = variantGroups(draft.variants);
  // Les couleurs du modèle et leurs photos (24/11) : pour un appareil dont le modèle est choisi. Les photos partent
  // tout de suite à l'API (elles appartiennent au modèle), le résumé de la tuile suit.
  const colorModelId = isDevice ? draft.deviceModelId : null;
  const { data: modelColors } = useModelColorsQuery(colorModelId ?? 0, { skip: !colorModelId });
  const colorsInfo = colorsSummary(colorRows(modelColors?.colors ?? [], palette));

  // La photo de chaque couleur du modèle, pour les deux feuilles d'un appareil.
  const colorPhotos = Object.fromEntries((modelColors?.colors ?? []).flatMap((entry) => (entry.photoUrl ? [[entry.name, entry.photoUrl]] : [])));

  async function addLot(made: VariantDraft[]) {
    // Les variantes vides que le formulaire portait au départ disparaissent.
    const kept = draft.variants.filter((variant) => variant.id !== undefined || variant.price !== "");
    const next = { ...draft, variants: [...kept, ...made] };
    if (!productId) {
      try {
        // Pas encore de rayon à la marque du modèle (un premier iPad, par exemple) : on le crée ici, pour que le produit soit
        // rangé avec les autres. Regarder des modèles ne crée donc rien.
        const model = isDevice && next.brandId === null ? models.find((item) => item.id === next.deviceModelId) : undefined;
        if (model && next.categoryId) {
          next.brandId = (await createBrand({ categoryId: next.categoryId, name: model.brand, makerName: model.brand }).unwrap()).id;
          set({ brandId: next.brandId });
        }
        const { id } = await createProduct(bodyFromDraft(next)).unwrap();
        const href = `/admin/produits?q=${encodeURIComponent(next.name)}&detail=${id}`;
        try {
          const stored = draftFromProduct(await fetchProduct(id).unwrap());
          setCreated({ name: next.name, href });
          setAdded(stored.variants);
          setLot(null);
        } catch {
          // Créé mais pas relu (réseau coupé) : les étiquettes restent dans chaque variante.
          if (draftKey) discardDraft(draftKey);
          router.push(href);
        }
      } catch {
        // L'erreur de l'API s'affiche dans la fenêtre (createState.error).
      }
      return;
    }
    setSendError(null);
    try {
      await updateProduct({ id: productId, body: bodyFromDraft(next) }).unwrap();
    } catch {
      // L'erreur de l'API s'affiche dans la fenêtre (updateState.error).
      return;
    }
    // La fiche relue : les variantes ajoutées ont leur identifiant (un second « Enregistrer » ne les recrée pas) et leurs
    // appareils, leur référence.
    const before = new Set(draft.variants.flatMap((variant) => variant.references));
    try {
      const saved = draftFromProduct(await fetchProduct(productId).unwrap());
      setDraft(saved);
      setSaved(saved);
      const fresh = saved.variants.map((variant) => ({ ...variant, references: variant.references.filter((one) => !before.has(one)) })).filter((variant) => variant.references.length > 0);
      if (fresh.length > 0) setAdded(fresh);
    } catch {
      // Enregistré, mais pas relu (réseau coupé) : les étiquettes restent dans chaque variante.
      const sent = asSaved(next);
      setDraft(sent);
      setSaved(sent);
    }
    setLot(null);
    onSaved?.();
  }

  // `color` : « + Neuf » ou « + Occasion » d'une couleur de la fenêtre des couleurs, la couleur est déjà posée.
  function addVariant(condition: "new" | "refurbished", color?: string) {
    if (isDevice) {
      updateState.reset();
      setLot({ condition, color });
      return;
    }
    const variant = color && kind ? unitDraft(kind, condition, color) : emptyVariant(condition, kind);
    set({ variants: [...draft.variants, variant] });
    setOpen(`variant:${variant.key}`);
  }

  // La photo principale d'un produit pas encore créé : envoyée juste après la création.
  const coverField = (
    <label className="block rounded-lg border border-dashed border-line bg-surface p-4">
      <span className="label">Photo principale (JPEG, PNG ou WebP, 5 Mo maximum)</span>
      <span className="mb-2 block text-sm text-ink-muted">Elle sera envoyée à la création. Les autres photos s&apos;ajoutent ensuite.</span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="mt-2 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-blue file:px-3 file:py-2 file:font-semibold file:text-on-brand"
        onChange={(event) => setCoverPhoto(event.target.files?.[0] ?? null)}
      />
      {coverPhoto ? <span className="mt-2 block truncate text-sm font-semibold">{coverPhoto.name}</span> : null}
    </label>
  );

  // Les lignes communes à toutes les fiches.
  const photosTile = (
    <SheetTile
      title="Photos"
      status={
        photos ? (photos.count > 0 ? `${photos.count} photo${photos.count > 1 ? "s" : ""}` : "Aucune photo") : (coverPhoto?.name ?? "À choisir")
      }
      state={(photos ? photos.count > 0 : coverPhoto) ? "done" : "todo"}
      preview={photos?.cover ? <ProductImage offline src={photos.cover} alt="" sizes="40px" /> : <GridIcon size={20} />}
      onClick={() => setOpen("photos")}
    />
  );
  const infoTile = (
    <SheetTile
      title="Nom et description"
      // Le nom est déjà le titre de la page : la tuile dit seulement où en est la description (20/12).
      status={!draft.name.trim() ? "Nom à écrire" : draft.description.trim() ? "Description écrite" : "Description à écrire"}
      state={draft.name.trim() && draft.description.trim() ? "done" : "todo"}
      preview={<DocumentIcon size={20} />}
      onClick={() => setOpen("info")}
    />
  );
  const typeTile = (
    <SheetTile
      title="Type et marque"
      status={category ? [brandName, makerName].filter(Boolean).join(" · ") || "Type à choisir" : "À choisir"}
      state={category && brandName ? "done" : "todo"}
      preview={<ClipboardCheckIcon size={20} />}
      onClick={() => setOpen("category")}
    />
  );

  // À la création d'un appareil, le choix reste à l'écran et la fenêtre d'ajout s'ouvre par-dessus.
  const choosing = !isEdit && (!started || isDevice);
  const lotError = (productId ? updateState.error : (brandState.error ?? createState.error)) as { data?: { error?: { message?: string } } } | undefined;

  // Le choix d'un appareil annonce lui-même son retour (marque, série, modèle) : deux annonces se marcheraient dessus.
  useAnnounceBackStep(isEdit ? null : !choosing ? backToChoice : asking === "details" && !isDevice ? backToCategory : null);

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {variantOnly ? null : choosing ? (
        <section className="space-y-4">
          <h2 className="text-lg font-bold">
            {asking === "category" ? "Quel type de produit ?" : isDevice ? "Quel modèle ?" : "Quel type d'accessoire ?"}
          </h2>
          <CategoryFields
            only={asking}
            highlight={picked || Boolean(initial.categoryId)}
            onBack={backToCategory}
            draft={draft}
            categories={categories}
            brands={brands}
            makers={makers}
            kind={kind}
            isDevice={isDevice}
            onChooseCategory={(id) => {
              chooseCategory(id);
              setAsking("details");
            }}
            onChooseModel={chooseModel}
            set={set}
          />
          {asking === "details" ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" className="btn btn-secondary" onClick={backToCategory}>
                Changer de catégorie
              </button>
              {/* Un appareil avance en touchant son modèle ; le bouton reste pour le modèle déjà choisi et les accessoires. */}
              {choiceDone ? (
                <button type="button" className="btn btn-primary" onClick={() => (isDevice ? setLot({ condition: "new" }) : setStarted(true))}>
                  Continuer
                </button>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : (
        <>
      {/* Le chemin du produit (catégorie, marque, série, modèle) : un choix fait avant la fiche, qui s'y lit en liens. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Breadcrumb
          items={
            trail ??
            selectionTrail({
              category: category?.name ?? null,
              brand: brandName,
              last: isDevice ? modelName : makerName,
            })
          }
        />
        {accessory ? null : (
          <CanEdit>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => (isEdit ? setOpen("category") : setStarted(false))}>
              {isEdit ? (isDevice ? "Changer le modèle" : "Changer la catégorie ou le type") : "Modifier le choix"}
            </button>
          </CanEdit>
        )}
      </div>

      {accessory && part === "vitrine" ? (
        <SheetList>
          {photosTile}
          {infoTile}
          {typeTile}
        </SheetList>
      ) : accessory && !isEdit ? (
        <AccessoryWindow
          draft={draft}
          set={set}
          typeName={brandName ?? null}
          makerName={makerName ?? null}
          photo={coverPhoto}
          onPhoto={setCoverPhoto}
          onChooseType={() => setOpen("category")}
          onOpenVariant={(key) => setOpen(`variant:${key}`)}
          onClose={() => setStarted(false)}
          onCreate={() => onSubmit()}
          isSaving={isLoading}
          error={error ? ((error as { data?: { error?: { message?: string } } }).data?.error?.message ?? "L'enregistrement a échoué") : null}
        />
      ) : accessory ? (
        <AccessorySheet
          draft={draft}
          set={set}
          typeName={brandName}
          onOpenVariant={(key) => setOpen(`variant:${key}`)}
          tiles={
            part === "stock" ? (
              infoTile
            ) : (
              <>
                {photosTile}
                {infoTile}
                {typeTile}
              </>
            )
          }
        />
      ) : (
        <SheetList>
          {/* La photo d'un appareil se règle dans Vitrine › Logos, séries et modèles (20/12) : pas de tuile Photos ici. */}
          {showVitrine && part !== "vitrine" ? photosTile : null}
          {kind ? (
            <>
              {showVitrine ? infoTile : null}
              {kind === "laptop" ? (
                <SheetTile
                  title="Usage"
                  status={usages.length === 0 ? "À choisir" : usages.join(", ")}
                  state={usages.length > 0 ? "done" : "optional"}
                  preview={<LaptopIcon size={20} />}
                  onClick={() => setOpen("usage")}
                />
              ) : null}
              {showVitrine ? (
                <SheetTile
                  title="Caractéristiques"
                  status={filledSpecs.length > 0 ? `${filledSpecs.length} renseignée${filledSpecs.length > 1 ? "s" : ""}` : "Facultatif"}
                  state={filledSpecs.length > 0 ? "done" : "optional"}
                  preview={<GridIcon size={20} />}
                  onClick={() => setOpen("specs")}
                />
              ) : null}
              {/* Un appareil a choisi sa catégorie et son modèle avant la fiche (chemin en haut). */}
              {isDevice || !showVitrine ? null : typeTile}
              {colorModelId && showVitrine ? (
                <SheetTile
                  title="Couleurs et photos"
                  status={modelColors ? colorsInfo.text : "Chargement…"}
                  state={modelColors ? colorsInfo.state : "optional"}
                  preview={
                    modelColors?.colors.find((color) => color.photoUrl)?.photoUrl ? (
                      <ProductImage offline src={modelColors.colors.find((color) => color.photoUrl)?.photoUrl ?? null} alt="" sizes="40px" />
                    ) : (
                      <GridIcon size={20} />
                    )
                  }
                  onClick={() => setListOpen("colors")}
                />
              ) : null}
              {showStock ? (
                <SheetTile
                  title={<ConditionBadge condition="new" />}
                  status={groupStatus(fresh, "new")}
                  state={groupState(fresh)}
                  preview={<span className="font-display text-base font-bold text-blue-ink">{fresh.variants.length}</span>}
                  onClick={() => setListOpen("new")}
                />
              ) : null}
              {/* Un accessoire ne se vend que neuf, les autres sortes d'appareils aussi en occasion. */}
              {isDevice && showStock ? (
                <SheetTile
                  title={<ConditionBadge condition="refurbished" />}
                  status={groupStatus(used, "used")}
                  state={groupState(used)}
                  preview={<span className="font-display text-base font-bold text-red">{used.variants.length}</span>}
                  onClick={() => setListOpen("used")}
                />
              ) : null}
            </>
          ) : null}
        </SheetList>
      )}
        </>
      )}

      <EditDialog done="Terminé"
        open={!accessory && listOpen === "new"}
        title="Neuf scellé"
        onClose={() => setListOpen(null)}
        toolbar={
          canEdit ? (
            <button type="button" className="btn btn-secondary btn-small" onClick={() => addVariant("new")}>
              <ConditionDot condition="new" /> + Neuf scellé
            </button>
          ) : undefined
        }
      >
        <VariantGroupPanel
          group={fresh}
          kind="new"
          empty="Aucun neuf scellé. Ajoutez une variante par couleur et stockage."
          onEdit={(key) => setOpen(`variant:${key}`)}
        />
      </EditDialog>

      <EditDialog done="Terminé"
        open={listOpen === "used"}
        title="Occasion"
        onClose={() => setListOpen(null)}
        toolbar={
          canEdit ? (
            <button type="button" className="btn btn-secondary btn-small" onClick={() => addVariant("refurbished")}>
              <ConditionDot condition="refurbished" /> + Occasion
            </button>
          ) : undefined
        }
      >
        <VariantGroupPanel
          group={used}
          kind="used"
          empty="Aucune occasion. Chaque appareil d'occasion a sa propre fiche d'état."
          onEdit={(key) => setOpen(`variant:${key}`)}
        />
      </EditDialog>

      {lot && kind ? (
        <LotCreator usage={draft.specs.find((row) => row.key === "Usage")?.value}
          onUses={setTiers}
          kind={kind}
          condition={lot.condition}
          color={lot.color}
          modelColors={models.find((model) => model.id === draft.deviceModelId)?.colors ?? []}
          colorPhotos={colorPhotos}
          giftOptions={giftOptions}
          productName={draft.name || modelName || "Nouvel appareil"}
          isSaving={productId ? updateState.isLoading : createState.isLoading}
          error={lotError ? (lotError.data?.error?.message ?? "L'enregistrement a échoué") : null}
          onClose={closeLot}
          onCreate={addLot}
        />
      ) : null}

      {added ? (
        <EditDialog
          done="Terminé"
          open
          title={added.reduce((sum, variant) => sum + variant.references.length, 0) > 1 ? `${added.reduce((sum, variant) => sum + variant.references.length, 0)} appareils au stock` : "1 appareil au stock"}
          size="md"
          onClose={() => {
            setAdded(null);
            if (!created) return;
            // La saisie ne s'efface qu'en partant : avant, la page derrière les étiquettes revenait à une question vide.
            if (draftKey) discardDraft(draftKey);
            router.push(created.href);
          }}
        >
          <DocumentButtons docs={labelChoices(added, created?.name ?? draft.name)} />
        </EditDialog>
      ) : null}

      <EditDialog done="Terminé" open={open === "photos"} title="Photos" locked={!canEdit} onClose={() => setOpen(null)}>
        {photos ? photos.panel : coverField}
      </EditDialog>

      <EditDialog done="Terminé" open={listOpen === "colors"} title="Couleurs et photos" locked={!canEdit} onClose={() => setListOpen(null)}>
        {colorModelId ? <ModelColorsPanel modelId={colorModelId} onAddVariant={part === "vitrine" ? undefined : (color, condition) => addVariant(condition, color)} /> : null}
      </EditDialog>

      <EditDialog
        open={open === "category"}
        locked={!canEdit}
        title={isEdit ? "Changer la catégorie ou le modèle" : "Catégorie et modèle"}
        onClose={closeWindow}
        closeLabel={hasFooter ? "Annuler" : "Fermer"}
        done={hasFooter ? undefined : "Terminé"}
      >
        {isEdit ? (
          <p role="note" className="rounded-lg border border-line bg-amber-soft p-3 text-sm text-ink">
            Attention : ce produit est peut-être déjà en vente. Les couleurs du modèle et leurs photos ne suivent pas un
            changement de modèle, et un accessoire ne peut pas être d&apos;occasion. Vérifiez les variantes ensuite.
          </p>
        ) : null}
        <CategoryFields
          draft={draft}
          categories={categories}
          brands={brands}
          makers={makers}
          kind={kind}
          isDevice={isDevice}
          onChooseCategory={chooseCategory}
          onChooseModel={chooseModel}
          set={set}
        />
        {footer()}
      </EditDialog>

      <EditDialog open={open === "info"} locked={!canEdit} title="Nom et description" onClose={closeWindow} closeLabel={hasFooter ? "Annuler" : "Fermer"} done={hasFooter ? undefined : "Terminé"}>
        <InfoFields draft={draft} set={set} />
        {footer()}
      </EditDialog>

      <EditDialog open={open === "usage"} locked={!canEdit} title="Usage du PC" onClose={closeWindow} closeLabel={hasFooter ? "Annuler" : "Fermer"} done={hasFooter ? undefined : "Terminé"}>
        <UsageChooser value={uses} onChange={setTiers} />
        {footer()}
      </EditDialog>

      <EditDialog open={open === "specs"} locked={!canEdit} title="Caractéristiques du modèle" onClose={closeWindow} closeLabel={hasFooter ? "Annuler" : "Fermer"} done={hasFooter ? undefined : "Terminé"}>
        <SpecsFields draft={draft} set={set} hidden={kind === "laptop" ? "Usage" : undefined} />
        {footer()}
      </EditDialog>

      <EditDialog
        open={Boolean(editedVariant)}
        title={
          editedVariant
            ? accessory
              ? `${versionLabel(editedVariant.options)}${editedVariant.status === "draft" ? " · brouillon" : ""}`
              : `${variantName(editedVariant) || (editedVariant.id ? `${CONDITION_LABELS[editedVariant.condition]} n° ${groupIndex + 1}` : `Nouveau : ${CONDITION_LABELS[editedVariant.condition].toLowerCase()}`)}${editedVariant.status === "draft" ? " · brouillon" : ""}`
            : "Variante"
        }
        onClose={closeWindow}
        closeLabel={hasFooter ? "Annuler" : "Fermer"}
        done={hasFooter ? undefined : "Terminé"}
        toolbar={
          editedVariant && kind && isDevice ? (
            <ConditionSwitch
              value={editedVariant.condition}
              disabled={!canEdit}
              onChange={(condition) => set({ variants: draft.variants.map((v) => (v.key === editedVariant.key ? withCondition(v, kind, condition) : v)) })}
            />
          ) : undefined
        }
      >
        {editedVariant && kind && isDevice ? (
          <DeviceEditor usage={draft.specs.find((row) => row.key === "Usage")?.value}
            onUses={setTiers}
            key={editedVariant.key}
            variant={editedVariant}
            kind={kind}
            giftOptions={giftOptions}
            modelColors={models.find((model) => model.id === draft.deviceModelId)?.colors ?? []}
            colorPhotos={colorPhotos}
            productId={productId}
            productName={draft.name}
            onArrived={(result) => applyArrival(editedVariant.key, result)}
            onChange={(next) => set({ variants: draft.variants.map((v) => (v.key === editedVariant.key ? next : v)) })}
            onRemove={() => removeDevice(editedVariant)}
          />
        ) : editedVariant && kind ? (
          <VariantEditor
            variant={editedVariant}
            index={groupIndex}
            kind={kind}
            canBeRefurbished={false}
            giftOptions={giftOptions}
            initialTab={variantOnly && editedVariant.id ? "price" : "features"}
            modelColors={models.find((model) => model.id === draft.deviceModelId)?.colors ?? []}
            productId={productId}
            productName={draft.name}
            optionKeys={accessory ? axesOf(draft.variants) : undefined}
            onArrived={(result) => applyArrival(editedVariant.key, result)}
            onChange={(next) => set({ variants: draft.variants.map((v) => (v.key === editedVariant.key ? next : v)) })}
            onRemove={accessory && draft.variants.length === 1 ? undefined : () => {
              // Un accessoire : le retrait agit sur le brouillon, après la même confirmation que dans la liste.
              if (accessory) {
                if (editedVariant.id) setRemoving(true);
                else removeAccessoryVersion(editedVariant.key);
                return;
              }
              removeDevice(editedVariant);
            }}
          />
        ) : null}
        {editedVariant
          ? footer(
              <>
                {/* Pour un appareil, le statut est à droite de la feuille. */}
                {isDevice ? null : (
                  <VariantStatusPicker
                    status={editedVariant.status}
                    onChange={(status) => set({ variants: draft.variants.map((v) => (v.key === editedVariant.key ? { ...v, status } : v)) })}
                  />
                )}
                {removing ? (
                  <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-red bg-red-soft p-3 text-sm">
                    <span className="font-semibold text-red">
                      {accessory
                        ? "Retirer cette version enregistrée ? Elle disparaîtra à l'enregistrement."
                        : "Retirer définitivement cette variante de la fiche ?"}
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger btn-small"
                      disabled={updateState.isLoading}
                      onClick={() => {
                        if (!accessory) {
                          save({ ...draft, variants: saved.variants.filter((v) => v.key !== editedVariant.key) });
                          return;
                        }
                        removeAccessoryVersion(editedVariant.key);
                      }}
                    >
                      Oui, retirer
                    </button>
                    <button type="button" className="btn btn-small" onClick={() => setRemoving(false)}>
                      Non
                    </button>
                  </div>
                ) : null}
              </>,
            )
          : null}
      </EditDialog>

      {/* Création : un seul envoi, en bas. Un appareil existant s'enregistre dans chaque fenêtre, un accessoire ici. */}
      {draftKey && !choosing && draft !== initial && draft.name ? (
        <button type="button" className="btn btn-secondary btn-small" onClick={() => discardDraft(draftKey)}>
          Tout effacer
        </button>
      ) : null}
      {started && !choosing && ((!isEdit && !accessory) || (isEdit && accessory && (dirty || sendError || error))) ? (
        <SaveBar
          missingOrigins={missingOrigins}
          missingBoxes={missingBoxes}
          badWarranties={badWarranties}
          error={sendError ? { data: { error: { message: sendError } } } : error}
          isLoading={isLoading}
          canSubmit={Boolean(kind) && (!isEdit || dirty)}
          todo={accessory ? accessoryProblems(draft) : undefined}
          submitLabel={accessory ? (isEdit ? "Enregistrer" : "Créer l'accessoire") : "Créer le produit"}
        />
      ) : null}
    </form>
  );
}

// Le titre de la fenêtre d'une variante (20/12) : ce qu'on vend, « Burgundy · 256 Go », plutôt qu'un numéro.
function variantName(variant: VariantDraft) {
  return [variant.options.Couleur, optionsWithoutColor(variant)].filter(Boolean).join(" · ");
}
