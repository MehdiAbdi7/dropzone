# Une référence par appareil : plan

**But :** une variante peut contenir plusieurs appareils, chacun avec sa référence, et chaque commande note la référence de l'appareil parti.

**Spec :** `docs/superpowers/specs/2026-12-27-lots-et-bonne-affaire-design.md`

**Choix précisé en écrivant le plan :** la référence d'une variante reste celle de son premier appareil (pas de code interne). Paniers, liens de story et étiquettes en place ne changent pas. Une variante sans ligne dans `variant_units` (accessoires, appareils déjà en base) se comporte exactement comme avant.

## Contraintes

- Aucune écriture ni migration sur Neon sans accord, sauvegarde d'abord. Les tests tournent sur la base locale (`.env.test`).
- Migration seulement additive.
- `stock` d'une variante à appareils = nombre de ses appareils disponibles.

## Modèle

`VariantUnit` (`variant_units`) : `id`, `variantId` (cascade), `reference` unique, `serialNumber?`, `batteryHealth?`, `available` (vrai), `createdAt`. Index `(variantId, available)`.
`ProductVariant` : `batteryHealthMax Int?`, `featured Boolean` (faux).

## Module `server/src/modules/products/variantUnits.ts`

- `createUnits(tx, variant: {id, reference}, kind, count)` : la première référence est celle de la variante si elle n'est à aucun appareil, les suivantes viennent de `newReferences`.
- `takeUnits(tx, variantId, quantity, pinned?: string): Promise<string[]>` : la référence demandée, sinon les plus anciennes disponibles. `[]` si la variante n'a pas d'appareils. 409 s'il n'en reste pas assez.
- `freeUnit(tx, reference): Promise<number | null>` : rend l'appareil, renvoie l'id de sa variante.
- `variantsByReference(db, references)` : retrouve chaque variante par sa référence ou par celle d'un de ses appareils.

## Tâches

1. [ ] Migration, module, création et modification de fiche (`tests/variantUnits.test.ts`) : 3 en stock donnent 3 références ; monter le stock ajoute ; baisser le stock d'une variante à appareils est refusé ; un accessoire n'en a pas.
2. [ ] Vente et retour : `takeStock` rend une ligne par appareil ; `restockItems` libère ; commande en ligne de 2 unités = 2 lignes, 2 références ; annulation rend les 2 ; Comptoir : la référence scannée est celle qui part.
3. [ ] Lectures par référence : prix d'achat, historique, facture, ventes, fiche de commande, remplacement, modification de commande, recherche.
4. [ ] Formulaire d'appareil (client), étiquettes de toutes les références.
5. [ ] Batterie entre deux, bandeau « Bonne affaire ».
6. [ ] Accessoires : tableau, prix par téléphone, corrections relevées.

## À surveiller

- Deux commandes en même temps sur le dernier appareil : une seule passe.
- Panier avec la même variante par sa référence et par celle d'un de ses appareils.
- Référence tapée à la main déjà prise par un appareil : refus clair.
- Cadeaux : ils passent par `takeStock` comme les autres lignes.
- Lots hors ligne du back-office : vérifier à la tâche 4 ce qu'ils gardent en mémoire.
