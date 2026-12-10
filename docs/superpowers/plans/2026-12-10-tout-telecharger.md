# Tout télécharger : plan

> **For agentic workers:** superpowers:executing-plans, tâche par tâche, test d'abord.

**Goal:** un bouton « Télécharger le back-office » qui garde les écrans et les données du rôle, pour travailler sans réseau.

**Architecture:** la liste de ce qu'il faut télécharger est une fonction pure (`download.ts`). La page lit les données (gardées par `catalog.ts`, comme aujourd'hui) ; le service worker garde les écrans et répond son avancement. Aucun changement d'API ni de base.

**Spec:** `jarvis/context/formation/ecommerce/conception-comptoir-dropzone.md`, sections « Tout télécharger » et « Rappel à la fermeture de la caisse ».

## Global Constraints

- Modifiable hors ligne : `/admin/vente`, `echange`, `livraisons`, `commandes`, `reparations`, `caisse`. Tout le reste en lecture seule, avec un message.
- Le service worker ne garde jamais une réponse RSC de Next.
- Tout est oublié à la déconnexion, au changement de compte et au 401 (inchangé).
- Seuls les écrans et les données permis au rôle (`canAccess` et la table de l'API : pas de 403).

## Review Focus

- Une lecture qui échoue : le reste est gardé, la ligne dit combien manquent.
- Rôle technicien et vendeur : aucune lecture interdite.
- Clic pendant la tournée automatique du catalogue : on l'attend, on ne finit pas « prêt » trop tôt.
- Pas de service worker (développement) : message, pas de blocage.
- Écriture hors ligne sur une page en lecture seule : message clair, rien en file.

### Task 1 : quoi garder

- Modify `client/src/lib/offline/catalogKeys.ts` (et son test) : `catalogKey` garde aussi les lectures des autres écrans (tableau de bord, clients, dépenses, historique, produits, catalogue, comptes, réglages, accueil, listes, reprises). Toujours refusés : écritures, `/admin/variants/:id/arrivals`, `/admin/cost-pin`, `/admin/parts/:id/movements`, `/auth/*`.
- Create `client/src/lib/offline/download.ts` + `download.test.ts` :
  `screensFor(role): string[]`, `readsFor(role, today: string): string[]`, `followUps(url: string, body: unknown): { reads: string[]; screens: string[]; photos: string[] }`.

### Task 2 : le service worker garde tous les écrans

- Modify `client/public/sw.js` : message `{ type: "download-screens", screens }` avec un port ; répond `{ done, total, failed }` après chaque écran. Toute navigation `/admin*` : réseau d'abord, copie gardée sinon.
- Test `serviceWorkerScreens.test.ts`.

### Task 3 : le bouton

- Modify `catalog.ts` : `warmCatalog` rend la tournée en cours au lieu de sortir ; export `keepData(url)`.
- Create `client/src/lib/offline/downloadAll.ts` : `downloadBackOffice(role)`, état lisible (`subscribeDownload`, `downloadState`), date et taille.
- Replace `features/admin/OfflineCatalogItem.tsx` par `DownloadItem.tsx` (tout le personnel).

### Task 4 : lecture seule hors ligne

- `features/admin/access.ts` : `editableOffline(path): boolean` (testé).
- `ReadOnly.tsx` : `useCanEdit` et le bandeau en tiennent compte (`useOnline`).
- `lib/api.ts` : une écriture sans file qui échoue faute de réseau dit « Hors ligne : cette page se consulte seulement. Réessaie avec du réseau. »

### Task 5 : rappel de caisse et barre du haut

- `features/admin/cash/CashPanel.tsx` : au comptage, « Chaque téléphone du magasin a-t-il retrouvé le réseau et ouvert l'application ? Les ventes pas encore envoyées seront refusées après le comptage. »
- `OfflineSync.tsx` / topbar : plus de chevauchement avec le logo à 320 px.

### Task 6 : vérification

`npm test`, `npx tsc --noEmit`, `npm run lint`, build, essai à l'écran avec `dzc-test-api` et `dzc-test-web`, puis serveurs arrêtés. Commit, PR.
