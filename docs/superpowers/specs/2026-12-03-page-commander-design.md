# Page Commander : à la marque, propre sur téléphone

Date : 03/12/2026. Statut : validée.

## Pourquoi

La page `/commande` est fade : titre nu, boutons radio standards, formulaire à plat, récapitulatif sans photo, total tout en bas
sur téléphone. Elle doit porter le thème et la marque DropZone, et être propre sur téléphone.

## Ce qui change

- En tête : le fil des étapes, Panier (fait, lien), Commander (en cours), Confirmation.
- Trois blocs numérotés, au fond « verre » et à la bordure dégradée du site (`--panel-bg`, `--panel-edge`) :
  1. Réception : Livraison ou Réservation au magasin en grandes tuiles avec icône. Les radios restent dans la page
     (clavier, lecteur d'écran), habillées en tuiles. Mêmes tuiles pour le mode de réservation et le jour.
  2. Vos coordonnées : les champs actuels, et le créneau ou l'adresse selon le choix.
  3. Validation : remarque, limitations des occasions, conditions générales, bouton.
- Récapitulatif avec la photo de chaque article (`CartLine.image`, `ProductImage`).

## Ordinateur (1024 px et plus)

Les trois blocs à gauche, le récapitulatif et le total collés à droite, avec la case des conditions et le bouton, comme aujourd'hui.

## Téléphone

- Résumé replié en haut : « 1 article, 7 100 DA », qui s'ouvre sur les articles avec photos.
- Tuiles côte à côte, icône au-dessus, pour gagner de la hauteur.
- Total, case des conditions et bouton à la fin du bloc 3.
- Barre collée en bas (la barre de navigation est déjà masquée sur cette page) : total et « Continuer », qui mène au bloc 3.
  Elle disparaît quand le bloc 3 est à l'écran, et pendant la saisie (le clavier ne doit pas être encombré).
  Un seul bouton de confirmation existe, toujours après la case des conditions (loi 18-05).
- Tailles en rem, aucune unité de hauteur d'écran. Zone sûre de l'iPhone respectée.

## Ce qui ne change pas

Champs, règles de validation, calculs du serveur, envoi de la commande, textes légaux, aucune case cochée d'avance.

## Approches

- A, habiller la page actuelle : rapide, mais elle reste un long formulaire.
- B, trois blocs numérotés (retenue par Mehdi) : la marque est visible et le client sait où il en est.
- C, une étape par écran : plus de clics et logique du formulaire à revoir.

## Tests

Règle de la barre du bas (bloc 3 visible, champ en saisie) en test pur. Écran à 320, 375, 430 px et ordinateur, clair et
sombre, livraison et réservation, sur une base locale jetable. Aucune commande passée sur la base en ligne.
