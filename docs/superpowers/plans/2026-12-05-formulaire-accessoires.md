# Accessoires au back-office Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une liste d'accessoires compacte sur téléphone et un formulaire d'accessoire sur une page qui génère les versions.

**Architecture:** La logique (références, versions, manques) vit dans des fonctions pures sur `VariantDraft`. Les variantes du brouillon sont la seule source de vérité : les valeurs cochées se déduisent d'elles. `ProductForm` garde l'état et l'envoi, un nouveau `AccessorySheet` affiche le formulaire quand `kind === "accessory"`.

**Tech Stack:** Next.js 16.4.6, React 19, TypeScript, RTK Query, Tailwind v4, Vitest ; API Express 5 et Prisma.

**Spec:** `docs/superpowers/specs/2026-12-05-formulaire-accessoires-design.md`

## Global Constraints

- Aucune migration. Un seul ajout à l'API : `series: string | null` dans la liste des modèles.
- Serveur mis en ligne avant le front ; le front accepte un modèle sans `series`.
- Les formulaires des appareils ne changent pas (sauf la référence proposée).
- 120 versions au plus. Référence : `/^[A-Z0-9-]{3,40}$/`.
- Tout prix d'achat passe par `CostInput`. En consultation (`useCanEdit`), rien ne s'écrit.
- Tests d'abord pour les fonctions pures (le front ne teste que des `.test.ts`, sans navigateur).
- Jamais Neon : ne pas lire `server/.env`, ne pas toucher à l'API de Mehdi, aucun script npm de `server/` autre que `test`, `typecheck`, `build`.
- Branche `feat/formulaire-accessoires`, commits `type(scope): message`, **sans aucune mention de Claude** (dépôt public).
- `client/AGENTS.md` : lire le guide de `node_modules/next/dist/docs/` avant d'écrire du code Next. Ne pas ajouter les fichiers non suivis déjà présents.
- Deux fichiers ne doivent pas différer seulement par la casse (Windows).

## Review Focus

1. Deux valeurs qui se nettoient pareil (« Galaxy S25 » et « Galaxy S25+ ») : références différentes (tâche 1).
2. La variante vide d'un produit neuf : jamais envoyée ni comptée à côté des versions générées (tâche 2).
3. Des variantes en ligne avec une valeur absente des listes : conservées avec leur identifiant (tâche 2).
4. Plus de 120 versions : signalé avant l'envoi (tâche 3).
5. Une API pas encore déployée, sans `series` : les modèles restent cochables (tâche 4).

## Fichiers

| Fichier | Rôle |
|---|---|
| `client/src/features/admin/products/sku.ts` | références uniques |
| `client/src/features/admin/accessory/accessoryVersions.ts` | ajouter, retirer des valeurs, prix communs |
| `client/src/features/admin/accessory/accessoryRules.ts` | modèles de formulaire, manques, libellés |
| `client/src/features/admin/accessory/modelGroups.ts` | téléphones par série, compatibilité |
| `client/src/features/admin/accessory/AccessorySheet.tsx` | le formulaire (sections 1 à 3, 6) |
| `client/src/features/admin/accessory/VersionList.tsx` | prix communs et lignes de versions |
| `client/src/features/admin/accessory/AccessoryRows.tsx`, `listRules.ts` | liste sur téléphone |

---

### Task 1: Références uniques

**Files:**
- Create: `client/src/features/admin/products/sku.ts`, `sku.test.ts`
- Modify: `client/src/features/admin/products/productDraft.ts:335-349` (`suggestSku`), `ProductForm.tsx` (appel `onSuggestSku`)

**Interfaces:**
- Produces: `skuPiece(text: string): string` ; `namePrefix(name: string): string` ; `uniqueSku(parts: string[], taken: Iterable<string>): string` ; `withSkus(variants: VariantDraft[], productName: string): VariantDraft[]` ; `suggestSku(base, variant, index, taken: string[] = []): string`.

- [ ] **Step 1: Tests**

```ts
expect(skuPiece("Galaxy S25+")).toBe("GALAXYS25PLUS");
expect(skuPiece("Écouteurs 1,5 m")).toBe("ECOUTEURS15M");
expect(namePrefix("Coque antichoc transparente iPhone")).toBe("COQANTTRAIPH");
expect(namePrefix("Coque antichoc renforcée iPhone")).toBe("COQANTRENIPH");
expect(uniqueSku(["ABC", "NOIR"], [])).toBe("ABC-NOIR");
expect(uniqueSku(["ABC", "NOIR"], ["ABC-NOIR", "ABC-NOIR-2"])).toBe("ABC-NOIR-3");
expect(uniqueSku(["A".repeat(60)], ["A".repeat(36)])).toBe(`${"A".repeat(36)}-2`);

// suggestSku : les modèles ne se confondent plus.
const skus = ["iPhone 16", "iPhone 16 Plus", "iPhone 16 Pro", "iPhone 16 Pro Max"].map((model) =>
  suggestSku("Coque transparente", { ...emptyVariant(), options: { Modèle: model } }, 0),
);
expect(new Set(skus).size).toBe(4);
const colors = ["Titane bleu", "Titane blanc"].map((c) => suggestSku("iPhone 15 Pro", { ...emptyVariant(), options: { Couleur: c } }, 0));
expect(new Set(colors).size).toBe(2);

// withSkus : remplit les vides, garde les autres, reste unique, sans modifier l'entrée.
const out = withSkus([{ ...emptyVariant(), sku: "GARDE-1" }, emptyVariant(), emptyVariant()], "Câble Apple");
expect(out.map((v) => v.sku)).toEqual(["GARDE-1", "CABAPP", "CABAPP-2"]);
```

- [ ] **Step 2:** `npm test -- sku` dans `client/` : échec attendu (module absent).
- [ ] **Step 3: Implémenter.** `skuPiece` : sans accents, majuscules, `+` → `PLUS`, seuls `A-Z0-9`. `namePrefix` : 3 premiers caractères de chacun des 4 premiers mots ; « ART » si le résultat fait moins de 3. `uniqueSku` : joindre par `-`, couper à 36, suffixe `-2`, `-3`… `withSkus` : parties = préfixe puis `skuPiece` de chaque valeur d'option. `suggestSku` : même forme qu'aujourd'hui (nom coupé à 16, `R{n}` pour une occasion), options entières, via `uniqueSku` ; `ProductForm` passe les SKU des autres variantes.
- [ ] **Step 4:** `npm test` : tout passe.
- [ ] **Step 5:** Commit `fix(produits): références proposées sans doublon`.

---

### Task 2: Les versions à partir des valeurs

**Files:**
- Create: `client/src/features/admin/accessory/accessoryVersions.ts`, `accessoryVersions.test.ts`

**Interfaces:**
- Produces:
  - `isBlank(v: VariantDraft): boolean` (sans `id`, sans option, `sku`, `price`, `stock` vides)
  - `valuesOf(variants, key: string): string[]` (ordre d'apparition)
  - `axesOf(variants): string[]`
  - `addValue(variants, key: string, value: string): VariantDraft[]`
  - `removeValue(variants, key, value): { variants: VariantDraft[]; savedRemoved: number }`
  - `fillEmpty(variants, patch: Bulk): VariantDraft[]` ; `applyAll(variants, patch: Bulk): VariantDraft[]` ; `type Bulk = Partial<Pick<VariantDraft, "price" | "stock" | "purchasePrice" | "warrantyMonths">>`

Règles de `addValue` (valeur déjà présente : rien) :
1. Les variantes vides (`isBlank`) disparaissent.
2. Aucune variante : une seule, avec cette valeur.
3. Axe nouveau : les variantes existantes reçoivent la valeur (même `id`).
4. Axe existant : une nouvelle variante par combinaison distincte des **autres** options présentes. Chacune copie prix, stock, prix d'achat et garantie de la première variante de même combinaison ; `sku`, `id`, `reference`, `gifts` vides.

`removeValue` : retire les variantes qui portent la valeur ; si c'était la dernière valeur de l'axe, retire seulement la clé (aucune variante perdue, `savedRemoved` = 0). S'il ne reste aucune variante, une `emptyVariant()`.

- [ ] **Step 1: Tests**

```ts
const start = [emptyVariant("new", "accessory")];
let list = addValue(addValue(start, "Modèle", "iPhone 16"), "Modèle", "iPhone 17");
expect(list.map((v) => v.options)).toEqual([{ Modèle: "iPhone 16" }, { Modèle: "iPhone 17" }]);
list = addValue(addValue(list, "Couleur", "Noir"), "Couleur", "Bleu");
expect(list).toHaveLength(4);

// Les versions en ligne gardent identifiant, prix, référence ; une valeur hors liste reste.
const saved = { ...emptyVariant(), id: 7, sku: "OLD-1", price: "4500", stock: "3", options: { Modèle: "Vieux modèle" } };
const next = addValue([saved], "Modèle", "iPhone 16");
expect(next[0]).toEqual(saved);
expect(next[1]).toMatchObject({ sku: "", price: "4500", stock: "3", options: { Modèle: "iPhone 16" } });
expect(next[1].id).toBeUndefined();

// Une combinaison retirée à la main n'est pas recréée par une valeur qui ne la concerne pas.
const partial = addValue(addValue(addValue(start, "Puissance", "20 W"), "Puissance", "65 W"), "Câble", "USB-C");
const trimmed = addValue(partial, "Câble", "Lightning").filter((v) => !(v.options.Puissance === "65 W" && v.options.Câble === "Lightning"));
const wider = addValue(trimmed, "Puissance", "100 W");
expect(wider.some((v) => v.options.Puissance === "65 W" && v.options.Câble === "Lightning")).toBe(false);
expect(wider).toHaveLength(5);

expect(removeValue([saved, next[1]], "Modèle", "Vieux modèle")).toMatchObject({ savedRemoved: 1 });
expect(removeValue([saved], "Modèle", "Vieux modèle").variants[0]).toMatchObject({ id: 7, options: {} });

expect(fillEmpty([saved, emptyVariant()], { price: "2500" }).map((v) => v.price)).toEqual(["4500", "2500"]);
expect(applyAll([saved, emptyVariant()], { price: "2500", stock: "" }).map((v) => [v.price, v.stock])).toEqual([["2500", "3"], ["2500", ""]]);
```

- [ ] **Step 2:** `npm test -- accessoryVersions` : échec attendu.
- [ ] **Step 3: Implémenter.** Fonctions pures, jamais de mutation. Dans `fillEmpty` et `applyAll`, une valeur de `patch` vide n'écrit rien.
- [ ] **Step 4:** `npm test` : tout passe.
- [ ] **Step 5:** Commit `feat(accessoires): versions générées à partir des valeurs`.

---

### Task 3: Modèles de formulaire et manques

**Files:**
- Create: `client/src/features/admin/accessory/accessoryRules.ts`, `accessoryRules.test.ts`

**Interfaces:**
- Consumes: `isBlank` (tâche 2).
- Produces:
  - `type TemplateId = "case" | "glass" | "charger" | "cable" | "pack" | "other"`
  - `TEMPLATES: Record<TemplateId, { label: string; axes: string[] }>` (libellés et axes du tableau de la spec)
  - `templateFor(typeName: string, productName: string): TemplateId`
  - `versionLabel(options: Options): string` (ordre `OPTION_ORDER_BY_KIND.accessory`, joint par « , » ; « Version unique » sans option)
  - `accessoryProblems(draft: ProductDraft): string[]`
  - `MAX_VERSIONS = 120`

- [ ] **Step 1: Tests**

```ts
expect(templateFor("Coques", "")).toBe("case");
expect(templateFor("Incassable Écran", "")).toBe("glass");
expect(templateFor("Chargeurs", "")).toBe("charger");
expect(templateFor("Chargeurs", "Pack chargeur Anker")).toBe("pack");
expect(templateFor("Chargeurs", "Câble Apple USB-C")).toBe("cable");
expect(templateFor("Ècouteurs sans fil", "Air Pods 5")).toBe("other");
expect(TEMPLATES.case.axes).toEqual(["Modèle", "Couleur"]);
expect(versionLabel({ Couleur: "Noir", Modèle: "iPhone 16" })).toBe("iPhone 16, Noir");

const ok = { ...emptyDraft(), name: "Coque", description: "Texte", variants: [{ ...emptyVariant(), price: "1", stock: "0" }] };
expect(accessoryProblems(ok)).toEqual([]);
expect(accessoryProblems({ ...ok, name: " ", description: "" })).toEqual(["le nom", "la description"]);
expect(accessoryProblems({ ...ok, variants: [emptyVariant(), emptyVariant()] })).toEqual(["le prix de 2 versions", "le stock de 2 versions"]);
const many = Array.from({ length: 121 }, () => ok.variants[0]);
expect(accessoryProblems({ ...ok, variants: many })).toContain("121 versions : 120 au plus");
```

Au singulier : « le prix de 1 version ». Le nom demande au moins 2 caractères.

- [ ] **Step 2:** `npm test -- accessoryRules` : échec attendu.
- [ ] **Step 3: Implémenter.** `templateFor` compare sans accents ni casse ; le nom du produit (pack, câble, coque, verre, chargeur) passe avant le nom du type.
- [ ] **Step 4:** `npm test` : tout passe.
- [ ] **Step 5:** Commit `feat(accessoires): modèles de formulaire et manques`.

---

### Task 4: Les téléphones par série

**Files:**
- Modify: `server/src/modules/models/model.service.ts` (`listModels`), `client/src/features/admin/api/catalogApi.ts` (`DeviceModel`)
- Create: `server/tests/modelSeries.test.ts`, `client/src/features/admin/accessory/modelGroups.ts`, `modelGroups.test.ts`

**Interfaces:**
- Produces: `GET /admin/models` rend `series: string | null` ; `DeviceModel.series?: string | null` ;
  `modelGroups(models: DeviceModel[]): { title: string; models: DeviceModel[] }[]` ;
  `compatibleAfter(compatibleIds: number[], models: DeviceModel[], modelName: string, added: boolean): number[]`.

- [ ] **Step 1: Test du serveur** (avec `resetDb`, `createCatalog`, `loginAs("admin")`, comme `screenSize.test.ts`) : créer une série « iPhone 15 » sur la marque iPhone du catalogue de test, y ranger `catalog.iphone`, puis vérifier que sa ligne a `series: "iPhone 15"` et celle de `catalog.galaxy` `series: null`.
- [ ] **Step 2:** `npm test -- modelSeries` dans `server/` (base de test locale) : échec attendu.
- [ ] **Step 3:** Ajouter `series: { select: { name: true } }` au `select`, aplatir en nom ou `null`.
- [ ] **Step 4:** `npm test -- modelSeries screenSize modelColorsAdmin partModels seriesAdmin` : tout passe.
- [ ] **Step 5: Tests du front**

```ts
const m = (id: number, name: string, series?: string | null, kind = "phone") =>
  ({ id, name, series, kind, brand: "Apple", slug: name, releaseYear: null, usage: 0, colors: [] }) as DeviceModel;
const groups = modelGroups([m(1, "iPhone 16", "iPhone 16"), m(2, "iPhone 16 Pro", "iPhone 16"), m(3, "Autre", null), m(4, "Dell", "XPS", "laptop")]);
expect(groups.map((g) => [g.title, g.models.length])).toEqual([["iPhone 16", 2], ["Apple, sans série", 1]]);
expect(modelGroups([m(1, "iPhone 16")])[0].models).toHaveLength(1); // API sans `series`
expect(compatibleAfter([9], [m(1, "iPhone 16")], "iPhone 16", true)).toEqual([9, 1]);
expect(compatibleAfter([9, 1], [m(1, "iPhone 16")], "iPhone 16", false)).toEqual([9]);
expect(compatibleAfter([9], [], "Vieux modèle", true)).toEqual([9]);
```

- [ ] **Step 6:** Implémenter : téléphones et tablettes seulement ; groupes triés par titre avec `localeCompare` numérique décroissant, « sans série » à la fin.
- [ ] **Step 7:** `npm test` (client) et `npm run typecheck` (server) passent. Commit `feat(accessoires): téléphones rangés par série`.

---

### Task 5: Le formulaire sur une page

**Files:**
- Create: `client/src/features/admin/accessory/AccessorySheet.tsx`, `VersionList.tsx`
- Modify: `client/src/features/admin/products/ProductForm.tsx`, `VariantEditor.tsx`

**Interfaces:**
- Consumes: tâches 1 à 4 ; `ChoicePicker` (`group="color"` ou `listId`, `multiple`), `useChoicesQuery`, `useModelsQuery`, `useScreenSizesQuery`, `InfoFields`, `SpecsFields`, `CostInput`.
- Produces:
  - `AccessorySheet({ draft, set, typeName, makerName, photo, onChangeType, onOpenVariant })`
  - `VersionList({ variants, onChange(variants), onOpen(key) })`
  - `VariantEditor` reçoit `optionKeys?: string[]` : s'il est donné, seuls ces choix s'affichent.

- [ ] **Step 1: `AccessorySheet`.** Sections de la spec dans l'ordre : Présentation (`InfoFields`, photo, type et marque, « Changer ») ; « Quel modèle de formulaire ? » en puces ; un bloc par axe ; `VersionList` ; « Options avancées » dans un `<details>` (garantie commune via `applyAll`, `SpecsFields`, compatibilité manuelle `CompatibleModelsPicker` seulement sans axe Modèle ni Taille).
  - Axes affichés = modèle de formulaire (nouveau produit) plus `axesOf(draft.variants)`. « + Ajouter un choix » propose les autres listes d'accessoires. Un axe sans liste dans la base dit « Crée la liste dans Listes ».
  - Modèle : `modelGroups`, une puce par téléphone, « Toute la série », un champ de recherche ; chaque ajout ou retrait appelle `addValue`/`removeValue` et `compatibleAfter`.
  - Taille de l'écran : après `addValue`, les variantes de cette taille sans téléphones reçoivent ceux de `useScreenSizesQuery`.
  - Autres axes : `ChoicePicker multiple`, la différence entre ancienne et nouvelle valeur donne l'appel.
  - `removeValue` avec `savedRemoved > 0` : confirmation en place « N version(s) enregistrée(s) seront retirées. », rien ne change avant « Oui, retirer ».
- [ ] **Step 2: `VersionList`.** En tête « Prix et stock pour toutes » : prix, stock, prix d'achat (`CostInput`, `revealKey="accessory:bulk"`) ; quitter un champ appelle `fillEmpty` ; « Appliquer à toutes » demande confirmation puis `applyAll`. Une ligne par version : `versionLabel`, champs prix et stock, « Détails », « Retirer » (confirmation si la variante a un `id` ; jamais sous une version). Nombre de versions en titre. Empilé sur téléphone, sur une ligne dès `sm`.
- [ ] **Step 3: Brancher dans `ProductForm`.** Quand `kind === "accessory"` et la fiche est commencée : `AccessorySheet` remplace les sections de tuiles. La fenêtre de variante existante sert à « Détails » (titre `versionLabel`, `optionKeys={axesOf(draft.variants)}`).
  - Envoi : création et modification passent par `withSkus(draft.variants, draft.name)` sur une **copie** envoyée ; le brouillon garde ses champs vides si l'API refuse.
  - Un accessoire n'a qu'un seul « Enregistrer » : ses fenêtres (Détails, Changer) n'ont pas de pied, leur bouton est « Terminé », et les fermer **ne revient pas** à `saved` (le comportement actuel de `closeWindow` effacerait tout le tableau non enregistré). « Retirer » dans la fenêtre agit sur le brouillon seul, après la même confirmation que dans la liste ; le statut brouillon reste réglable dans la fenêtre.
  - Avant l'envoi : `accessoryProblems(draft)` affiché dans la barre (« À compléter : … ») ; bouton inactif tant qu'il reste un manque.
  - Barre collante en bas, `SaveBar` : « Créer l'accessoire » ou « Enregistrer » (en modification, actif seulement si `dirty`), cachée en consultation ; contenu dans `<fieldset disabled={!canEdit}>`.
  - Un arrivage continue de passer par `applyArrival`.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` dans `client/` : aucun échec ni erreur.
- [ ] **Step 5:** Commit `feat(accessoires): formulaire sur une page avec génération des versions`.

---

### Task 6: La liste sur téléphone et la vérification à l'écran

**Files:**
- Create: `client/src/features/admin/accessory/listRules.ts`, `listRules.test.ts`, `AccessoryRows.tsx`
- Modify: `client/src/app/admin/catalogue/types/[id]/page.tsx`, `README.md` (section « où trouver quoi »)

**Interfaces:**
- Produces: `filterAccessories<T extends { name: string; maker: { id: number } | null }>(items: T[], q: string, makerId: number | "all"): T[]` ; `rowSummary(p: { minPrice: number; variantCount: number }): string` ; `AccessoryRows({ products })`.

- [ ] **Step 1: Tests**

```ts
const items = [{ name: "Câble Apple", maker: { id: 1 } }, { name: "Bloc Anker", maker: { id: 2 } }, { name: "Verre", maker: null }];
expect(filterAccessories(items, "cable", "all").map((p) => p.name)).toEqual(["Câble Apple"]);
expect(filterAccessories(items, "", 2).map((p) => p.name)).toEqual(["Bloc Anker"]);
expect(rowSummary({ minPrice: 3500, variantCount: 5 })).toBe(`Dès ${formatPrice(3500)} · 5 versions`);
expect(rowSummary({ minPrice: 6500, variantCount: 1 })).toBe(formatPrice(6500));
```

- [ ] **Step 2:** `npm test -- listRules` : échec attendu. Puis implémenter.
- [ ] **Step 3: `AccessoryRows`** (`sm:hidden`) : recherche, puces « Tout N » et une par marque, lignes de la spec (vignette 56 px, nom sur 2 lignes, `rowSummary`, « N en stock » ou « Rupture de stock », badge « Brouillon »), toute la ligne liée à `/admin/produits/{id}`. Dans la page, la grille par marque passe en `hidden sm:block` ; « + Ajouter » en haut.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` passent.
- [ ] **Step 5: Vérification à l'écran** à 375 px puis 1280 px, avec une API simulée ou une base locale jetable (API lancée par `dev:once`, ports à part, hôte et nom de base contrôlés avant). Attendu :
  - liste : environ 80 px par produit, aucun défilement horizontal ;
  - créer une coque, deux séries et deux couleurs, un prix, un stock : aucune fenêtre de variante ouverte, références uniques en base ;
  - rouvrir : mêmes versions ; ajouter une couleur garde les anciennes ; retirer une valeur enregistrée demande confirmation ;
  - un verre : les téléphones suivent la taille ; consultation : rien ne s'écrit ;
  - la fiche d'un smartphone est inchangée.
  Serveurs, base et compte de test supprimés ensuite ; dire ce qui n'a pas été vu.
- [ ] **Step 6:** Commit `feat(accessoires): liste compacte sur téléphone`.

---

## Mise en ligne (par Mehdi)

Fusion de la PR après CI verte. Le serveur doit être déployé avant le front ; dans l'intervalle, les téléphones restent cochables sans regroupement par série.
