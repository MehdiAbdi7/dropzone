# Les pièces rangées par téléphone

## Pourquoi

La page Pièces est une liste par catégorie : on n'y retrouve pas les pièces d'un téléphone précis. On veut partir du
téléphone et ne voir que les pièces qui vont dessus.

## Ce qu'on veut

- Un parcours : marque, puis série, puis modèle, puis les pièces de ce modèle, rangées par catégorie.
- À la création et à la modification d'une pièce, on choisit un ou plusieurs appareils compatibles.
- Depuis un modèle, « Nouvelle pièce pour ce modèle » l'a déjà coché.
- La recherche par nom reste, sur toutes les pièces.
- Les pièces sans appareil se retrouvent dans « Sans appareil », pour les rattacher.

## Hors sujet

- Un stock séparé par téléphone.
- Filtrer les pièces d'une fiche de réparation selon l'appareil (l'appareil y est un texte libre).
- Créer des marques, séries ou modèles depuis la page Pièces : ce sont ceux du Catalogue.

## Approches

| | Pour | Contre |
|---|---|---|
| **A. Stock partagé (choisi par Mehdi)** : une pièce, un stock, liée à plusieurs modèles | Correspond à la boîte réelle, un seul arrivage | Pas de réservation par modèle |
| B. Un stock par téléphone | Réserve des pièces à un modèle | La même boîte risque d'être comptée deux fois |

## Décisions

- Lien plusieurs à plusieurs entre `Part` et `DeviceModel`. Les stocks et le journal ne changent pas.
- Une pièce peut n'avoir aucun appareil.
- Seuls les modèles rangés dans une série sont proposés (comme dans la Boutique).
- La liste marque, série, modèle est lisible par tous ceux qui lisent les pièces (le technicien n'a pas le Catalogue).
- Rattacher des appareils suit le droit de créer et de modifier une pièce : admin et technicien.
