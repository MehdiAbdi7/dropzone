# Responsable magasin et prix protégés : plan

**Spec :** `docs/superpowers/specs/2026-12-13-role-responsable-magasin-design.md`. Une branche, deux étapes, une PR.

## Étape 1, le rôle
- Migration additive `store_manager` sur l'énumération `Role`.
- API : la table `ACCESS_RULES` passe de l'escalier (`min`) à des listes explicites (`roles`), le responsable des
  commandes n'héritant plus du vendeur. Groupes : STAFF, COUNTER (seller, store_manager), ORDERS (order_manager,
  store_manager), SHOP (store_manager). `repairAccess.ts`, comptes, noms affichés (admin devient « Gérant »),
  session renouvelée pour store_manager.
- Écrans : `access.ts`, menu, barre du bas, tableau de bord, Comptes, boutons Modifier/Supprimer, atelier,
  interrupteur de pause.

## Étape 2, les coûts
- `POST /cost-pin/verify` rend `unlock` (JWT 30 s, compte et code en cours).
- `adminAccess` : en-tête `X-Cost-Unlock` valide, les coûts passent ; sinon retirés partout (fin de `showsCost`),
  et un coût reçu d'un non-admin est ignoré à l'écriture.
- 20 essais ratés par jour et par compte ; empreinte hors ligne au seul admin.
- Écrans : `Cost` / `CostInput` redemandent les données avec le laissez-passer.

## Points à surveiller
- Une fiche enregistrée sans code ne doit jamais effacer un prix d'achat.
- Le bénéfice net et les dépenses ne sortent jamais pour store_manager.
- La file hors ligne d'un compte qui perd un droit est refusée : ses saisies doivent rester visibles.
