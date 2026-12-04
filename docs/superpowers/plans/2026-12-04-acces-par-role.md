# Accès par rôle : consultation et tableaux de bord, plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chaque compte du personnel voit un back-office rempli, modifie ses pages, consulte les autres, et arrive sur un tableau de bord de son métier.

**Architecture:** Le serveur ouvre des `GET` dans la table `access.ts` (fermée par défaut) et continue de retirer les coûts. Le front distingue voir (`canAccess`) et modifier (`canEdit`), avec un seul composant pour cacher les actions et un verrou posé une fois dans les fenêtres. Les tableaux de bord réutilisent les routes existantes.

**Tech Stack:** Express 5, Prisma, Vitest + supertest ; Next.js (App Router), RTK Query, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-04-acces-par-role-design.md`

## Global Constraints

- Seuls ajouts en écriture : `POST /models` et `POST /choices` pour vendeur et responsable.
- Bénéfice et marge jamais hors admin ; le prix d'achat garde ses seules exceptions actuelles. Le technicien reçoit `GET /variants` **sans** prix d'achat.
- Fermés hors admin : historique, `/stats`, comptes, personnalisation, journaux de stock hors technicien, arrivages, réglage du code des prix d'achat, `/produits/nouveau`.
- Aucune migration. Textes de l'interface en français, sans tiret long. KISS, DRY, YAGNI.
- Ne jamais lire `server/.env`. Tests et essais à l'écran sur la base locale (`.env.test`).
- Messages de commit sans mention de Claude (mémoire de Mehdi). Commit et push seulement avec son accord.
- Préalable : les correctifs de `fix/echange-modeles-vendeur` sont commités et fusionnés ; partir ensuite de `origin/main`, branche `feat/acces-consultation`. Le serveur est mis en ligne avant le front.

## Review Focus

1. Technicien sur une route ouverte (`/variants`, `/orders/:id`, `/products/:id`, `/trade-ins`) : aucune clé `unitCost`, `purchasePrice`, `partsCost`, `profit`, `margin` dans la réponse (tâche 1).
2. Adresse avec un mot à la place d'un numéro ou d'une couleur (`/models/3/colors/Noir%20Titane`, `/orders/abc`) : la première passe si la règle la couvre, la seconde reste à l'admin (tâche 1).
3. Rôle en consultation : aucune alerte sonore ni pastille de commandes à traiter (tâche 2).
4. Ancien favori ou adresse tapée vers une page fermée : retour sur `/admin`, sans boucle (tâche 2).
5. Tableau de bord quand une requête échoue ou revient vide : message ou « rien à faire », jamais un chargement sans fin (tâche 4).

---

### Task 1: Droits de lecture au serveur

**Files:**
- Modify: `server/src/middlewares/access.ts`
- Test: `server/tests/access.unit.test.ts`, `server/tests/accessMatrix.test.ts`

**Interfaces:**
- Produces: les `GET` ci-dessous répondent aux rôles indiqués ; `STAFF: Role[] = ["technician", "seller", "order_manager"]`, `COUNTER: Role[] = ["seller", "order_manager"]`.

| Rôles | Routes ajoutées ou élargies |
|---|---|
| STAFF | `GET /models`, `/models/screen-sizes`, `/models/:id/colors`, `/models/:id/colors/:color`, `/choices`, `/brands`, `/accessory-makers`, `/gift-options`, `/catalog`, `/catalog/categories/:id`, `/catalog/brands/:id`, `/catalog/series/:id`, `/products`, `/products/:id`, `/variants`, `/trade-ins`, `/orders`, `/orders/:id`, `/deliveries/summary` |
| COUNTER | `GET /customers` |
| COUNTER (écriture) | `POST /models`, `POST /choices` |

`GET /parts`, `/part-categories`, `/part-devices` sont déjà ouvertes. Les écritures sur les commandes restent `min: "order_manager"`.

- [ ] **Step 1: Mettre les tests à jour (rouges)**

Dans `access.unit.test.ts` : retirer des listes `SELLER_ROUTES` et `MANAGER_ROUTES` les `GET` passés en liste de rôles, ajouter la liste attendue des règles `roles` ci-dessus. Ajouter :

```ts
it("laisse passer une couleur écrite en toutes lettres, pas un mot à la place d'un numéro", () => {
  expect(roleCanCall("technician", "GET", "/models/3/colors/Noir%20Titane")).toBe(true);
  expect(roleCanCall("technician", "GET", "/orders/abc")).toBe(false);
});
it.each(["seller", "order_manager"] as const)("le %s crée un modèle, sans le modifier ni le supprimer", (role) => {
  expect(roleCanCall(role, "POST", "/models")).toBe(true);
  expect(roleCanCall(role, "PATCH", "/models/1")).toBe(false);
  expect(roleCanCall(role, "DELETE", "/choices/1")).toBe(false);
});
```

Dans `accessMatrix.test.ts` : retirer de « réservée à l'admin » les lignes `GET /customers`, `GET /trade-ins`, `GET /products` ; y ajouter `GET /variants/1/arrivals`, `PATCH /products/1`, `PATCH /trade-ins/1`. Ajouter un bloc qui crée le catalogue (`createCatalog`), des variantes avec un prix d'achat et une commande, puis :

```ts
it.each(["/variants", "/orders", "/orders/1", "/products", "/products/1", "/trade-ins"])(
  "le technicien lit %s sans aucun coût",
  async (path) => {
    const res = await agents.technician.get(`/admin${path}`).expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/"(unitCost|purchasePrice|partsCost|repairCost|profit|margin)":/);
  },
);
```

Le même test pour `seller` sur la même liste sans `/variants` (le vendeur y garde le prix d'achat).

- [ ] **Step 2:** `npx vitest run tests/access.unit.test.ts tests/accessMatrix.test.ts` → échecs attendus sur les nouvelles routes.
- [ ] **Step 3: Implémenter dans `access.ts`**

Les règles du tableau. `repairCost` (frais de remise en état d'une reprise, un coût) rejoint `COST_KEYS` dans `utils/withoutCosts.ts` et l'expression des tests ci-dessus ; le prix de reprise (`price`), annoncé au client, reste. Dans la compilation, `:color` devient `[^/]+`, tout autre paramètre reste `\d+`. Dans `adminAccess`, l'exception `showsCost` (corps non nettoyé) ne vaut que si `ROLE_RANK[role] >= ROLE_RANK.seller`.

- [ ] **Step 4:** mêmes tests puis `npm test -- --run` et `npm run typecheck` → verts (seul `backofficeSchema` peut échouer sous Windows).
- [ ] **Step 5: Commit** `feat(droits): consultation du back-office pour tous les rôles du personnel`

---

### Task 2: Voir, modifier, menus

**Files:**
- Modify: `client/src/features/admin/access.ts`, `navConfig.ts`, `AdminNav.tsx`, `AdminTopbar.tsx`, `alerts/usePendingDeliveries.ts`, `exchange/ExchangeDone.tsx`, `sales/PhoneOrderForm.tsx`, `app/admin/layout.tsx`
- Create: `client/src/features/admin/ReadOnly.tsx`
- Test: `access.test.ts`, `navConfig.test.ts`

**Interfaces:**
- Produces:
  - `canAccess(role: Role, path: string): boolean` (voir)
  - `canEdit(role: Role, path: string): boolean` (modifier)
  - `homeFor(role)` rend `/admin` pour tout le personnel
  - `ReadOnly.tsx` : `useCanEdit(): boolean` (rôle et chemin courant), `CanEdit({ children })`, `ReadOnlyBanner()`

Droits (E = `canEdit`, V = `canAccess` seul) :

| Chemin | seller | order_manager | technician |
|---|---|---|---|
| `/admin` (exact), `/admin/compte`, `/admin/reparations` | E | E | E |
| `/admin/vente`, `/admin/echange` | E | E | V |
| `/admin/reglages`, `/admin/facture`, `/admin/caisse` | E | E | |
| `/admin/livraisons`, `/admin/commandes` | V | E | V |
| `/admin/catalogue`, `/admin/produits`, `/admin/reprises` | V | V | V |
| `/admin/pieces` | V | V | E |
| `/admin/clients` | V | V | |

`/admin/produits/nouveau`, `/admin/historique`, `/admin/comptes`, `/admin/accueil`, `/admin/listes`, `/admin/categories`, `/admin/modeles` : admin seul.

- [ ] **Step 1: Réécrire les tests (rouges)** : le tableau ci-dessus en `it.each` pour `canAccess` et `canEdit`, plus :

```ts
it.each(["seller", "order_manager", "technician"] as const)("le %s n'ouvre pas la création de produit", (role) => {
  expect(canAccess(role, "/admin/produits/nouveau")).toBe(false);
  expect(canAccess(role, homeFor(role))).toBe(true);
});
```

Dans `navConfig.test.ts` :
- `visibleSections` : vendeur et responsable `["accueil","vente","commandes","catalogue","atelier","clients"]`, technicien `["accueil","vente","commandes","catalogue","atelier"]`.
- `bottomBarFor` : seller `["accueil","vente","commandes","catalogue"]`, featured `"vente"` ; order_manager mêmes clés, featured `"commandes"` ; technician `["accueil","vente","atelier","catalogue"]`, featured `"atelier"` ; admin inchangé. `more` : les autres sections visibles, dans l'ordre de `NAV_SECTIONS`.
- La place en relief : `bottomBarFor(role).items` peut être réordonnée pour que `featured` soit à l'index `Math.floor((items.length + 1) / 2)`.

- [ ] **Step 2:** `npx vitest run src/features/admin` → rouge.
- [ ] **Step 3: Implémenter** `access.ts` (deux listes par rôle, `under` existant, `/admin` et l'exclusion de `/produits/nouveau` traités à part) puis `bottomBarFor`.
- [ ] **Step 4: Passer chaque usage de `canAccess` en revue** : deviennent `canEdit` l'alerte des commandes (`layout.tsx`), les deux `skip` de `usePendingDeliveries`, « Tester le son » (`AdminTopbar`), « Fixer les prix » (`ExchangeDone`, chemin `/admin/reprises`), la note de réservation illimitée (`PhoneOrderForm`). Les liens qui ne font que consulter gardent `canAccess`. Le lien « Réglages » du menu n'apparaît que si `canAccess(role, "/admin/reglages")`.
- [ ] **Step 5:** `ReadOnly.tsx` et `<ReadOnlyBanner />` dans `layout.tsx`, juste avant `<PageRestart>`. Texte : « Consultation seule : votre compte peut regarder cette page, pas la modifier. » Rien si `canEdit`.
- [ ] **Step 6:** `npx vitest run`, `npx tsc --noEmit`, `npx eslint src/features/admin` → verts.
- [ ] **Step 7: Commit** `feat(back-office): menus complets et droits voir/modifier`

---

### Task 3: Pages en consultation

**Files (Modify, sous `client/src/`):**
- `features/admin/products/EditDialog.tsx`, `products/SaveBar.tsx`
- `app/admin/catalogue/page.tsx`, `catalogue/[id]/page.tsx`, `catalogue/marques/[id]/page.tsx`, `catalogue/series/[id]/page.tsx`, `catalogue/types/[id]/page.tsx`, et ce qu'ils montent (`features/admin/catalog/*`, `BrandsEditor.tsx`, `products/ModelColorsPanel.tsx`)
- `app/admin/produits/page.tsx`, `produits/[id]/page.tsx`
- `features/admin/exchange/TradeInCard.tsx`
- `features/admin/orders/OrderWindow.tsx`, `OrderDetails.tsx`, `CallSheet` (dans `features/admin/orders/`)
- `app/admin/vente/page.tsx`, `echange/page.tsx`
- `app/admin/pieces/page.tsx` et `features/admin/parts/PartCard.tsx` (vérification)

**Interfaces:**
- Consumes: `useCanEdit()`, `CanEdit` (tâche 2).
- Produces: `ShopPicker` sans `onPick` affiche les cartes sans bouton « + » (prix, stock, « Détail » restent).

Règle unique, à appliquer partout :
1. Un bouton ou un formulaire **sur la page** qui écrit (créer, supprimer, réordonner, publier, envoyer une photo) : entouré de `<CanEdit>`.
2. Un bouton qui **ouvre une fenêtre pour regarder** reste ; `EditDialog` place son contenu et sa barre d'outils dans `<fieldset disabled={!useCanEdit()} className="contents">`. Le bouton de fermeture reste hors du verrou.
3. `SaveBar` ne rend rien en consultation. Sur la fiche produit, les champs posés directement sur la page vont dans le même `fieldset`.
4. `OrderWindow` : sans `canEdit(role, "/admin/commandes")`, pas de `StepActions`, la frise et la fiche client restent. `OrderDetails` : « Modifier » et « Supprimer » seulement pour `role === "admin"` (le responsable les voit aujourd'hui et reçoit un refus). La facture reste proposée si `canAccess(role, "/admin/facture")`.
5. Vente et Échange sans `canEdit` : titre et `<ShopPicker />` seul, sans ticket.

- [ ] **Step 1: `ShopPicker` sans ajout** : rendre `onPick` facultatif dans `VariantPicker` et `VariantCard` (sans lui, pas de bouton « + »). Pas de logique pure à tester : vérification à l'écran (étape 3).
- [ ] **Step 2: Appliquer la règle page par page**, dans l'ordre : fenêtres, commandes, vente et échange, produits, catalogue, reprises, pièces.
- [ ] **Step 3: Vérifier à l'écran** avec trois comptes d'essai sur la base locale (API `.env.test` sur 5102, front sur 3620). Pour chaque rôle et chaque page marquée V : la page se remplit, le bandeau est là, aucun bouton d'écriture actif, et `read_network_requests` ne montre aucun 403. Un 403 est une route oubliée : l'ajouter à la tâche 1 avec son test. Pour chaque page E : un geste d'écriture marche encore.
- [ ] **Step 4:** `npx vitest run`, `npx tsc --noEmit`, `npx eslint src` → verts.
- [ ] **Step 5: Commit** `feat(back-office): pages en consultation pour les rôles non concernés`

---

### Task 4: Un tableau de bord par métier

**Files:**
- Create: `client/src/features/admin/dashboard/dashboardRules.ts`, `dashboardRules.test.ts`, `SellerDashboard.tsx`, `ManagerDashboard.tsx`, `TechnicianDashboard.tsx`, `AdminDashboard.tsx`, `DashboardCard.tsx`
- Modify: `client/src/app/admin/page.tsx` (ne garde que le choix par rôle)

**Interfaces:**
- Produces:
  - `todaysPickups<T extends { pickupDate: string | null; pickupTime?: string | null }>(orders: T[], today: string): T[]` : celles dont `pickupDate` commence par `today`, triées par heure
  - `repairsWithStatus<T extends { status: RepairStatus }>(repairs: T[], status: RepairStatus): T[]`
  - `DashboardCard({ title, value, note, href }: { title: string; value: string; note?: string; href: string })`
- Consumes: `useCashTodayQuery`, `useAdminOrdersQuery`, `useDeliverySummaryQuery`, `useRepairsQuery`, `usePartsQuery`, `isOutOfStock` (`parts/partsView.ts`), `algiersDate` (`lib/algiersTime.ts`).

`AdminDashboard` est la page actuelle déplacée sans changement.

| Fichier | Blocs |
|---|---|
| Seller | Caisse du jour (ouvrir ou voir) ; boutons Vente `/admin/vente`, Échange `/admin/echange`, Commande par téléphone `/admin/vente` ; réservations du jour (`type: "pickup", status: "reserved", page: 1, limit: 50`) ; réparations « Prêt » (`stage: "ongoing"`) |
| Manager | Commandes à confirmer (`type: "delivery", stage: "new"`, total) ; livraisons en cours et à encaisser, colis retournés (`useDeliverySummaryQuery`) ; réservations du jour |
| Technician | Compte par étape (Reçu, Devis à valider, En réparation, Prêt) ; liste « à diagnostiquer » (`received`) ; liste « devis en attente » (`quote`) ; pièces épuisées |

- [ ] **Step 1: Tests (rouges)**

```ts
it("garde les réservations du jour, de la plus tôt à la plus tard", () => {
  const orders = [
    { id: 1, pickupDate: "2026-12-04", pickupTime: "15:00" },
    { id: 2, pickupDate: "2026-12-05", pickupTime: "09:00" },
    { id: 3, pickupDate: "2026-12-04T00:00:00.000Z", pickupTime: "10:00" },
    { id: 4, pickupDate: null, pickupTime: null },
  ];
  expect(todaysPickups(orders, "2026-12-04").map((o) => o.id)).toEqual([3, 1]);
});
it("rend une liste vide quand aucune fiche n'a l'état demandé", () => {
  expect(repairsWithStatus([{ status: "received" as const }], "ready")).toEqual([]);
});
```

- [ ] **Step 2:** `npx vitest run src/features/admin/dashboard` → rouge. Si `AdminOrderRow` n'a pas `pickupTime`, l'ajouter au type après vérification de la réponse de `GET /orders`.
- [ ] **Step 3: Implémenter** les fonctions, puis les composants. Chaque bloc a ses trois états : « Chargement… », message d'erreur (`errorMessage`), liste vide en clair (« Aucune réservation aujourd'hui. »). Aucun chiffre d'affaires global. Habillage : classes `card` et titres du tableau de bord actuel.
- [ ] **Step 4:** tests, types, eslint verts ; puis à l'écran, les quatre comptes, ordinateur et taille téléphone, thème clair et sombre.
- [ ] **Step 5: Commit** `feat(back-office): un tableau de bord par métier`
