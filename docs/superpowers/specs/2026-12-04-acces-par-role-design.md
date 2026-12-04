# Back-office : consultation pour tous les rôles et tableaux de bord par rôle

## Intention

Un compte vendeur, technicien ou responsable commande ne voit aujourd'hui que ses pages : menus presque vides, impression d'application incomplète. Chaque compte doit voir un back-office rempli, travailler sur ses pages et consulter les autres sans rien pouvoir y modifier.

## Buts, hors périmètre, à éviter

- But : barre latérale et barre du bas remplies pour tous les rôles, un tableau de bord adapté à chaque métier.
- Hors périmètre : nouveaux rôles, droits réglables par compte, nouvelles fonctions métier.
- À éviter : un bouton caché mais une route ouverte en écriture, un bénéfice ou une marge visible hors admin, des pages en double.

## Approches

- **A, retenue par Mehdi** : les pages de l'admin, en consultation, boutons d'action cachés. Un seul écran à maintenir.
- B : mêmes pages avec boutons grisés. Écrans chargés de boutons morts.
- C : pages de consultation séparées. Code en double.

## Droits par page

M = modifie (droits d'aujourd'hui), C = consultation, vide = fermé. L'admin a tout.

| Page | Vendeur | Responsable | Technicien |
|---|---|---|---|
| Tableau de bord (le sien) | M | M | M |
| Vente, Échange | M | M | C |
| Livraisons, Réservations | C | M | C |
| Catalogue, Produits, fiche produit, Reprises | C | C | C |
| Réparations | M | M | M |
| Pièces | C | C | M |
| Clients | C | C | |
| Réglages, Facture, Caisse | M (comme aujourd'hui) | M | |
| Mon compte | M | M | M |
| Historique, Comptes, Personnalisation | | | |

Les droits fins actuels de l'atelier (rendre, supprimer, remplacer, corriger le stock) ne changent pas.

Seul ajout en écriture : vendeur et responsable peuvent **créer** un modèle ou une valeur de liste manquante (boutons « L'ajouter » et « Ajouter » de la reprise). Modifier et supprimer restent à l'admin.

## Serveur

La protection reste dans `server/src/middlewares/access.ts`, fermée par défaut.

- On n'ouvre que les `GET` nécessaires aux pages marquées C, plus `POST /models` et `POST /choices` au vendeur.
- Coûts, bénéfices et marges restent retirés par `withoutCosts`. Les exceptions actuelles (`costFor` pour le technicien à l'atelier, `showsCost` pour la recherche de variantes) ne s'étendent à personne : en ouvrant `GET /variants` au technicien, il le reçoit sans prix d'achat.
- Restent fermés : historique, statistiques de l'admin, comptes, journaux de stock et arrivages (ils montrent des coûts), réglage du code des prix d'achat.
- Les tests `access.unit` et `accessMatrix` listent chaque route ouverte, et vérifient qu'aucune réponse ouverte ne contient un coût pour un rôle qui ne doit pas le voir.

## Écran

- `client/src/features/admin/access.ts` répond à deux questions : `canAccess(role, chemin)` (voir) et `canEdit(role, chemin)` (modifier).
- Page en consultation : bandeau « Consultation seule » posé une fois dans la mise en page du back-office ; boutons d'action de la page cachés. Les fenêtres s'ouvrent pour regarder, leur contenu est dans un `fieldset disabled` posé une fois dans `EditDialog`.
- Vente et Échange pour le technicien : le parcours de recherche de produit (prix, stock, détail), sans ticket ni encaissement.
- Barre latérale : les mêmes sections pour tous, moins les fermées. Barre du bas : Accueil, Ventes, Commandes, Catalogue, Plus. Le bouton central est Ventes (vendeur), Réparations (technicien), Commandes (responsable et admin). Pour le technicien, Réparations prend la place de Commandes dans la barre.
- Après connexion, chacun arrive sur `/admin`.

## Tableaux de bord

Construits avec les routes existantes, sans nouvelle route de statistiques. Aucun chiffre d'affaires global hors admin.

| Rôle | Blocs |
|---|---|
| Vendeur | Caisse du jour ; boutons Vente, Échange, Commande par téléphone ; réservations attendues aujourd'hui ; réparations prêtes à rendre |
| Responsable commande | Commandes à confirmer ; livraisons en cours et à encaisser ; retours ; réservations du jour |
| Technicien | Réparations par étape ; à diagnostiquer ; devis en attente ; pièces en stock bas |
| Admin | Le tableau de bord actuel, inchangé |

## Livraison en trois étapes

1. Droits de lecture au serveur (avec les deux créations), tests.
2. Menus, barre du bas, pages en consultation.
3. Les trois tableaux de bord.

Le serveur est mis en ligne avant le front. Aucune migration.

## Laissé à la réalisation

Texte exact du bandeau, découpage des composants, seuil « stock bas » (reprendre celui de la page Pièces s'il existe).
