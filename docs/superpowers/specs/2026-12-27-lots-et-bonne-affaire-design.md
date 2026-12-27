# Lots d'occasions et « Bonne affaire »

Date : 27/12/2026. Rien n'est codé. Remplace la conception du 24/12 (Occasion+ : table des lots et page à part).

## Pourquoi

- Le client voit 6 variantes pour 6 iPhone 16 noirs identiques. Il ne devrait en voir qu'une.
- Le patron : « si demain je te ramène 200 pièces de 13 Pro Max, même état, batteries entre ça et ça, tu peux me les mettre
  en vente ? » Aujourd'hui, ce serait 200 fiches à créer et 200 variantes à faire défiler.
- « Chaque téléphone a sa référence. Ça, on doit vraiment le garder. Comme ça, on sait ce que les clients ont pris. »
- Un arrivage comme celui-là doit se voir sur le site : toujours premier, avec un bandeau qui le suit partout.

Mesuré sur le site le 27/12 : 123 occasions en stock pour 128 appareils. 18 variantes sont des copies et deviendraient 4
(iPhone 16 noir, iPhone 13 minuit, iPhone 15 Pro Max titane naturel, S24 Ultra gris). À l'inverse, 3 variantes ont plusieurs
téléphones sous UNE seule référence (SMART0159 × 2, SMART0185 × 3, SMART0188 × 3) : pour elles, on ne sait pas lequel est parti.

## Buts

1. Un lot de téléphones identiques est une seule variante par couleur, avec sa quantité.
2. Chaque téléphone garde sa référence, de l'étiquette jusqu'à la garantie.
3. La batterie est exacte ou « 86 à 94 % ».
4. Tout se crée à la main dans le back-office, plusieurs couleurs d'un coup.
5. Un bouton met une variante en avant : première de sa catégorie dans « Nos derniers arrivages », bandeau violet partout.

Hors sujet : les neufs scellés (l'IMEI des neufs reste à décider), les statistiques des bonnes affaires, une page dédiée aux
lots. L'ordre des modèles de la Boutique ne change pas (tri par gamme, règle du 25/12).

## Approches

1. **Regrouper à l'affichage seulement.** Les 6 variantes restent, le site les montre comme une. Écarté : 200 téléphones
   restent 200 fiches à créer, et un prix à changer 200 fois.
2. **Une variante avec un nombre, sans plus.** Existe déjà (stock 3 sous SMART0188). Écarté : on perd la référence de chaque
   téléphone.
3. **Une variante par couleur, avec la liste de ses téléphones.** Retenu (« Oui » de Mehdi le 27/12). Le client voit la
   variante et sa quantité, le magasin voit chaque téléphone.
4. **La page de lot du 24/12.** Écarté : un parcours de plus à entretenir. Le bandeau suffit à mettre le lot en valeur.

## Ce que voit le client

Le chemin ne change pas : affiche du modèle, Occasion, couleur, fiche du produit.

- **Affiche.** Le nombre d'une couleur est celui de ses variantes : l'iPhone 16 noir passe de 7 à 2, une couleur de 100
  téléphones identiques affiche 1.
- **Fiche.** Plus de « Variante 1 sur 6 » quand la couleur n'en a qu'une. « Batterie 86 à 94 % », avec une seule barre verte
  remplie jusqu'à 86, ce que le client est sûr d'avoir. « En stock : 6 » à la place de « Référence ». Le choix de la quantité
  apparaît tout seul (10 au plus par commande, comme aujourd'hui).
- **Cartes.** L'étiquette dit « Batterie 86 à 94 % ».
- **Après l'achat.** Une ligne par téléphone, avec sa référence dans la fiche d'état, comme pour toute occasion. La batterie
  exacte remplace la fourchette quand on la connaît.
- Un téléphone seul garde l'affichage actuel, référence comprise.

## Ce que fait le magasin

**Créer.** Dans « + Occasion », la couleur devient une liste « couleur + quantité » : Rose 100, Noir 50, Blanc 20. Le reste se
remplit une fois. La batterie a un sélecteur en pilule « Exacte / Fourchette ». L'enregistrement crée 3 variantes, 170
références à la suite et propose les 170 étiquettes. Un autre stockage ou un autre prix est une autre variante.

**Occasion identique.** Si une occasion existe déjà avec les mêmes caractéristiques, le même prix et le même état, le
formulaire propose « Ajouter à celle-ci » ou « Garder à part ». Seule la batterie peut différer : la fourchette s'élargit.

**Ajouter des téléphones.** Le bouton « + Arrivage » des neufs s'ouvre aux lots : quantité et prix d'achat, le prix d'achat
moyen se recalcule (par `CostInput`, comme partout).

**La liste des téléphones.** Un bouton sur la variante ouvre une fenêtre : référence, IMEI et batterie exacte (facultatifs),
« En stock », « Réservé » ou « Vendu » avec sa commande, étiquette. « Sortir du lot » en fait une occasion à part, avec sa
référence : un téléphone rayé, par exemple.

**Regrouper l'existant.** Un bouton « Regrouper » apparaît sur les occasions identiques, et sur une occasion qui a plusieurs
téléphones sous une seule référence. C'est Mehdi qui clique : aucun script n'écrit sur la vraie base.
Le lot garde toutes les références, les photos (8 au plus) et la date d'arrivage la plus récente.

**Vendre au Comptoir.** Scanner l'étiquette ajoute CE téléphone au ticket. Le scanner deux fois ne l'ajoute pas deux fois.
Choisi à la main dans le catalogue, le vendeur dit lequel dans une liste. Une vente ou un échange ne s'encaisse pas sans ça.

**Commande en ligne, par téléphone ou réservation.** Le site attribue le plus ancien téléphone libre. À la préparation, la
fenêtre de la commande montre sa référence en grand ; en scanner un autre le remplace et laisse une trace.

**Hors ligne**, une vente rejoue ces mêmes règles au retour du réseau.

**Un téléphone déjà attribué est scanné au Comptoir.** Il se vend quand même : la commande en attente reçoit un autre téléphone
du lot, avec une trace. Seulement s'il ne reste que lui, la vente est refusée et la commande est nommée.

**Droits.** Créer, regrouper, sortir du lot et mettre en avant suivent les droits de la modification d'un produit. Le vendeur
voit les références, il ne les change pas.

## « Bonne affaire »

- **Bouton** « Mettre en avant » dans la fiche d'une variante, à la création comme à la modification. Il va sur un lot, un
  téléphone seul, un neuf ou un accessoire, et sur autant de variantes qu'on veut.
- **Ordre** dans « Nos derniers arrivages » : les variantes en avant d'abord, la dernière activée en premier, puis les autres
  par date. Le carrousel des occasions de l'accueil suit le même ordre.
- **Éteint**, la variante reprend sa place. **Épuisée**, elle disparaît seule ; si du stock revient, elle revient en avant.
- La carte de l'accueil ouvre exactement cette variante (aujourd'hui elle ouvre seulement la bonne couleur).

Le bandeau suit la variante (demande de Mehdi : « tu dois l'afficher partout ») :

| Endroit | Forme |
|---|---|
| Accueil, derniers arrivages | pilule violette à cheval sur le haut de la carte, bord violet |
| Accueil, carrousel des occasions | étiquette violette à côté de « Occasion » |
| Affiche du modèle et résultats de la Boutique | étiquette à côté de « Occasion » dès que sa couleur est choisie, étoile violette sur le rond de cette couleur, et l'affiche ouvre la fiche sur elle |
| Fiche du produit | étiquette dans le titre, étoile sur sa puce quand la couleur a plusieurs variantes |
| Accessoires | carte et fenêtre d'achat |
| Panier, récapitulatif | étiquette à côté de l'état |
| Confirmation, suivi, « Mon compte » | la même, gardée sur la commande même si le bouton est éteint ensuite |
| Back-office | liste du stock, Comptoir, fenêtre d'une commande |

Pas de bandeau : la loupe de l'en-tête et les cartes d'une série ou d'un modèle entier (elles ne montrent pas de variante), les
papiers (ticket, garantie, facture, bon de commande).

Violet : `--brand-violet`, déjà réservé aux gros arrivages le 24/12. Rien n'est posé sur les photos.

## Données

Une seule migration, qui ajoute sans rien modifier : l'API en ligne continue de marcher avant le déploiement.

- `product_variants.battery_max` : le haut de la fourchette, `battery_health` en est le bas. CHECK : entre 0 et 100, au-dessus
  de `battery_health`.
- `product_variants.featured_at` : quand le bouton a été activé, vide sinon.
- `order_items.featured` : le bandeau au jour de la commande.
- `variant_units`, un téléphone d'un lot : `variant_id` (cascade), `reference` unique, `serial_number` unique et facultatif,
  `battery_health` facultatif, `taken_at` (vide : en stock).
- Déclencheur `note_change` sur `variant_units`, et `note_catalog_change()` qui retrouve le produit par la variante, comme pour
  `variant_media` : sans lui, « Chercher les nouveautés » ne verrait pas un IMEI corrigé.

Règles :

- Seul un lot a des lignes dans `variant_units`. Une occasion seule reste comme aujourd'hui, sa référence sur la variante.
- Un lot prend un code interne (`LOT0001`) pour l'adresse et le panier. Il n'est ni imprimé, ni montré au client.
- Un code n'est jamais dans les deux tables : `newReferences` et les contrôles de doublon lisent les deux.
- Le stock d'un lot est le nombre de ses téléphones libres. Toute écriture prend d'abord le verrou de la ligne de la variante
  (la baisse conditionnelle de `takeStock` le fait déjà) : deux clients ne reçoivent jamais le même téléphone.
- **Une ligne de commande par téléphone**, avec sa référence. L'historique, la facture, la garantie et l'atelier marchent alors
  comme pour une occasion seule. Avec une ligne « × 3 », l'atelier ne saurait pas lequel est en panne, et remplacer un
  téléphone bloquerait les deux autres.

Côté API, une ligne de ticket accepte la référence d'un téléphone (Comptoir) ou le code d'un lot (site). Un module
`variantUnits.ts` porte tout : retrouver, prendre, rendre, remplacer, créer, regrouper, sortir du lot.

## Pièges trouvés dans le code

- `purgeSoldMedia` compare la référence de la commande à celle de la variante : sans correction, les photos d'un lot seraient
  supprimées alors que son dernier téléphone est seulement réservé.
- `buildConditionReport` écrit « Réf. » : jamais le code du lot dans le panier, la vraie référence sur la commande.
- `withSheets`, l'historique, la facture et le détail des ventes lisent l'IMEI et la batterie par la référence : une seule
  fonction partagée doit savoir chercher aussi dans `variant_units`.
- `restockItems` et la modification d'une commande rendent le stock par référence : ils libèrent aussi le téléphone.
- L'export Excel du stock garde une ligne par téléphone, sinon l'inventaire perd les références.
- Hors ligne, la recherche gardée doit trouver la référence d'un téléphone : le résultat porte la liste des téléphones du lot.
- Le grand formulaire du produit n'envoie jamais les téléphones (corps limité à 100 Ko) : la liste a ses propres routes.
- L'onglet Accessoires est trié par produit et limité à 48 : les accessoires en avant demandent leur propre lecture.
- Sur ordinateur, le fondu du bord de la bande cache une partie de la première carte : le départ est à décaler.
- Sur téléphone, « Occasion » et « Bonne affaire » doivent tenir sur une ligne, pour rester alignés avec la colonne Neuf.
- `writeStock.ts` crée une variante par occasion : il créera un lot.

## Mes choix, à corriger si besoin

1. Le mot « Bonne affaire ».
2. Entre plusieurs variantes en avant, la dernière activée passe première.
3. Au Comptoir, le vendeur désigne toujours le téléphone vendu. C'est la seule façon d'être sûr de la référence.
4. En ligne, l'attribution est automatique. Limite : si l'employé prend un autre téléphone sans le scanner, la référence
   enregistrée est fausse. D'où la référence en grand à la préparation.
5. La couleur ouverte au départ sur l'affiche reste la moins chère (règle du 25/12) ; l'étoile montre où est l'affaire.

Conseil d'usage : trois couleurs en avant prennent les trois premières places avec le même modèle. Une seule couleur par
modèle laisse voir plus de choix.

## Tests attendus

Serveur, sur la base de test locale :
- deux commandes en même temps sur le dernier téléphone : une passe, l'autre est refusée ;
- annulation, réservation expirée, retour, suppression et modification d'une commande : le bon téléphone revient, le stock d'un
  lot égale toujours ses téléphones libres ;
- téléphone nommé déjà vendu, déjà attribué, dernier du lot ;
- remplacement à la préparation, avec sa trace ;
- regrouper (stock, fourchette, prix d'achat moyen, références, photos), refuser deux occasions différentes, sortir du lot ;
- numérotation sans doublon entre les deux tables ;
- recherche par référence et par IMEI d'un téléphone ;
- photos gardées tant qu'une commande tient le dernier téléphone ;
- ordre des arrivages, variante épuisée ou en brouillon absente.

Client : texte de la batterie, code scanné deux fois, scan hors ligne, occasion identique repérée, bandeau présent à chaque
endroit du tableau, panier gardé avant la mise à jour.

À l'écran : ordinateur, tablette et téléphone, thèmes clair et sombre, sans débordement.

## Mise en ligne

1. Une branche, une PR.
2. Avec l'accord de Mehdi : sauvegarde de Neon, puis la migration.
3. Fusion, déploiement.
4. Mehdi clique « Regrouper » sur les 4 groupes et les 3 références partagées, puis saisit la fourchette de batterie à la place
   de la phrase « Batterie entre 86 et 94 % selon l'appareil ».
