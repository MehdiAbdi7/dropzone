# Une seule page « Produits » au back-office

## Pourquoi
Stock et Rangement montrent les mêmes produits par deux chemins, sur 4 pages de profondeur, avec des boutons qui changent
de place. La page doit d'abord montrer les produits qu'on a et permettre de les modifier et de les supprimer.

## Buts et non-buts
- Buts : un seul écran ; « Modifier » et « Supprimer » toujours au même endroit ; peu de chiffres ; PC et téléphone.
- Non-buts : changer la boutique, les droits, la base (aucune migration : le seuil de stock bas a été retiré à la demande de Mehdi), la fiche produit.
- Échec si : un réglage d'aujourd'hui disparaît, ou si la page redevient chargée.

## Approches
- **A, choisie** : un seul écran, arbre Catégorie > Marque > Série à gauche, produits à droite. Le plus gros travail.
- B : cartes comme dans la boutique, stock au dernier niveau. Plus rapide à faire, mais toujours 4 clics.
- C : une liste filtrée, rayons dans une fenêtre. Le plus simple, réglages des séries à l'étroit.

## La page
Sous-onglets : « Produits » et « Reprises » (« Rangement » disparaît).

```
[ Chercher…            ] [Filtres]                          [+ Nouveau produit]
Tous les produits    | Smartphones > iPhone            [Modifier] [Supprimer]
v Smartphones        | + Nouvelle série
  v iPhone           | [photo] iPhone 18 Pro  295 000 DA  5  [Modifier] [Supprimer]
      iPhone 18      | [photo] iPhone 17      ...
  > Samsung          |
> Tablettes          |
+ Catégorie          |
```

- L'en-tête de droite porte « Modifier » et « Supprimer » du rayon ouvert, et « + » pour le niveau du dessous.
- « Modifier » un rayon ouvre une fenêtre : nom ; pour une série, ses modèles (ajout, retrait, ordre).
- Une ligne : photo, nom, prix, stock, étiquette seulement s'il y a un problème. Toucher la ligne ouvre le stock par
  variante et « + Arrivage ».
- Téléphone : un bouton « Rayon » ouvre l'arbre dans une fenêtre.
- Accessoires : l'arbre montre les types puis les marques.
- « Tous les modèles » et « Exporter » restent, en boutons discrets sous l'arbre. « Voir la boutique » dans la fenêtre du rayon.
- Les anciennes adresses `/admin/catalogue/...` renvoient vers la page avec le bon rayon ouvert.

## Images
Vont dans Personnalisation, onglets « Site web » (accueil, images des catégories et des types, couvertures des séries,
logos des marques) et « Back-office » (les listes). **Les photos des produits et des coloris restent dans la fiche.**

## Supprimer
- Qui : le Gérant seul, comme aujourd'hui (les autres rôles regardent ; ces boutons ne s'affichent pas pour eux).
- Rayon : actif seulement s'il est vide, sinon grisé avec la raison (« 12 produits dedans »).
- Produit : **mon choix**, actif seulement sans stock (« 5 en stock »), pour ne pas effacer du stock par erreur.
- Toujours une confirmation qui nomme ce qu'on supprime.

## Laissé à la réalisation
Découpage des composants, en réutilisant `EditDialog`, les éditeurs existants et les lectures `/admin/catalog`.
Les lots 4 à 7 (ajustement de stock, actions en masse, douchette, inventaire) viennent après.

## Changement après essai (20/12)
La colonne de gauche, puis les rangées de pilules en haut, encombraient la page. Le rayon se choisit maintenant avec un
bouton « Rayon ▾ » qui ouvre une fenêtre (catégorie, marque, série ; « Tous les modèles » et « Exporter » en bas). La
page ne montre que le rayon choisi, ses boutons et ses produits. Cela remplace le croquis ci-dessus.
