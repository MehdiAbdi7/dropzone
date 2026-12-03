# Pièces par téléphone, plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** retrouver les pièces d'un appareil par marque, série et modèle, avec un stock partagé entre modèles compatibles.

**Architecture:** une relation Prisma plusieurs à plusieurs `Part` / `DeviceModel`, une route qui donne l'arbre marque, série, modèle, et une page Pièces qui descend cet arbre.

**Tech Stack:** Express, Prisma, PostgreSQL, Zod, Next.js, RTK Query, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-pieces-par-telephone-design.md`

## Global Constraints

- KISS, DRY, YAGNI. Textes en français. Titres du back-office en vraies balises de titre, `.label` ou `admin-title`.
- Pas de migration qui touche aux stocks ou au journal des pièces.
- Téléphone : aucune unité de hauteur d'écran.
- Pas de commit sans la demande de Mehdi, aucune mention de Claude dans les commits.

## Review Focus

- Une pièce sans appareil reste visible, dans « Sans appareil ».
- Modifier une pièce sans envoyer `modelIds` garde ses liens ; `modelIds: []` les retire tous.
- Un modèle inconnu est refusé (400) sans rien créer.
- Supprimer un modèle du Catalogue garde la pièce, seul le lien disparaît.
- Une marque ou une série sans modèle n'apparaît pas dans le parcours.

---

### Task 1: le lien en base et dans l'API des pièces

**Files:**
- Modify: `server/prisma/schema.prisma` (modèles `Part` et `DeviceModel`)
- Create: `server/prisma/migrations/20261203200000_part_models/migration.sql`
- Modify: `server/src/modules/parts/part.schema.ts`, `part.service.ts`
- Test: `server/tests/partModels.test.ts`

**Interfaces:**
- Produces: `Part.compatibleModels DeviceModel[] @relation("PartModels")` ; corps `POST/PATCH /admin/parts` avec `modelIds?: number[]` (60 au plus, entiers positifs) ; chaque pièce renvoyée porte `modelIds: number[]`.

- [ ] Tests : « crée une pièce pour deux modèles et la renvoie avec leurs numéros » (`modelIds` égal aux deux, en tri croissant) ; « garde les liens sans `modelIds`, les retire avec `[]` » ; « refuse un modèle inconnu : 400 « Ce modèle n'existe pas », aucune pièce créée » ; « supprimer un modèle garde la pièce avec `modelIds: []` » ; « un arrivage change le stock vu par les deux modèles ».
- [ ] `npx vitest run tests/partModels.test.ts` : échec.
- [ ] Schéma, migration (table de liaison seule), `connect` à la création, `set` à la modification, erreur Prisma `P2025` traduite en 400.
- [ ] `npx prisma generate && npx vitest run tests/partModels.test.ts tests/parts.test.ts tests/repairRoles.test.ts` : tout passe.

### Task 2: l'arbre marque, série, modèle

**Files:**
- Create: `server/src/modules/parts/partDevices.service.ts`
- Modify: `part.routes.ts`, `part.controller.ts`, `server/src/middlewares/access.ts`
- Test: `server/tests/partModels.test.ts`

**Interfaces:**
- Produces: `GET /admin/part-devices` renvoie `{ id: number; name: string; category: string; series: { id: number; name: string; models: { id: number; name: string }[] }[] }[]` (une entrée par marque ; catégories par position, marques par position, modèles par `seriesPosition`). Règle d'accès : `roles: ["technician", "seller", "order_manager"]`.

- [ ] Tests : « donne les marques avec leurs séries et modèles » ; « ignore une marque ou une série sans modèle » ; « le technicien et le vendeur la lisent, un client reçoit 403 ».
- [ ] Échec, implémentation, `npx vitest run tests/partModels.test.ts tests/accessMatrix.test.ts` : tout passe.

### Task 3: choisir les appareils compatibles

**Files:**
- Modify: `client/src/features/admin/api/partsApi.ts` (`modelIds`, `usePartDevicesQuery`, types `PartDeviceBrand`)
- Modify: `client/src/features/admin/parts/partsView.ts`, `PartFormDialog.tsx`, `PartsManagerDialog.tsx`
- Create: `client/src/features/admin/parts/ModelPicker.tsx`
- Test: `client/src/features/admin/parts/partsView.test.ts`

**Interfaces:**
- Produces: `modelOptions(brands): { id: number; label: string; brandId: number; seriesId: number }[]` (label « Marque Modèle » sans répéter la marque si le nom commence par elle) ; `partPatchBody` envoie `modelIds` seulement si l'ensemble a changé ; `ModelPicker({ value: number[], onChange })` ; `PartForm` accepte `initialModelIds?: number[]`.

- [ ] Tests : libellé sans répétition ; `partPatchBody` ne renvoie rien pour les mêmes modèles dans un autre ordre, renvoie `[]` quand on les retire tous.
- [ ] Échec, implémentation (`ModelPicker` : une recherche, au plus 12 propositions, les choisis en pastilles qu'un toucher retire), `npx vitest run src/features/admin/parts` : tout passe.

### Task 4: le parcours sur la page Pièces

**Files:**
- Modify: `client/src/app/admin/pieces/page.tsx`
- Create: `client/src/features/admin/parts/DeviceBrowser.tsx`
- Modify: `partsView.ts`, `PartCard.tsx` si besoin
- Test: `partsView.test.ts`

**Interfaces:**
- Produces: `partsOfModel(parts, modelId)`, `partsWithoutModel(parts)`, `byCategory(parts, categories): { id: number; name: string; parts: T[] }[]` (catégories vides absentes).
- Le choix vit dans l'adresse : `?marque=3&serie=8&modele=21`, ou `?sans=1` : le bouton retour du téléphone remonte d'une étape. Un numéro inconnu ramène à l'étape précédente.

- [ ] Tests des trois fonctions.
- [ ] Échec, implémentation : marques par catégorie, puis séries, puis modèles (avec le nombre de pièces), puis les `PartCard` par catégorie et « Nouvelle pièce pour ce modèle ». La recherche par nom passe devant le parcours. Sans `modelIds` (API pas encore déployée), tout est « Sans appareil ».
- [ ] `npx tsc --noEmit && npx eslint . && npx vitest run && npm run build` côté client, `npx tsc && npx vitest run` côté serveur.
- [ ] Vérification à l'écran avec la fausse API, téléphone et ordinateur.
