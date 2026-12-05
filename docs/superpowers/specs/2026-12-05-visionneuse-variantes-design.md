# Visionneuse des variantes (PC portables et tablettes), 05/12

## Pourquoi

Sur un PC ou une tablette, la couleur compte peu et il est difficile d'avoir la même photo pour chaque couleur. Le client doit surtout
trouver nos variantes neuves et d'occasion, avec leurs caractéristiques.

## Ce qui est décidé

- Pour les sortes `laptop` et `tablet`, avec ou sans couleurs de modèle. Les smartphones, montres et accessoires ne changent pas.
- La même visionneuse qu'aujourd'hui, mais on glisse (ou flèches) entre les **variantes** de l'état choisi, de la moins chère à la plus chère.
- La grande photo est la photo principale du produit (sinon la photo de la couleur de la variante, sinon le dessin de la sorte).
- Dessous : les photos et la story de la variante affichée, puis son titre, sa couleur, ses options, son prix et sa position.
- La fiche complète de la variante (NewCard ou RefurbishedCard) est affichée directement. Rien n'attend un clic.
- Une seule variante : ni flèches ni compteur. Plus de 8 : le compteur seul, sans les traits.
- Parcours : une seule étape finale « État et offres ». Les pages `/produits/<slug>`, `/neuf` et `/occasion` mènent à la visionneuse.
- Les liens de story (`variante`) ouvrent la variante ; `couleur` ou `apercu` ouvrent la première variante de cette couleur.

## Approches

1. Une liste de lignes, une par variante : tout se compare d'un coup, mais le style change.
2. La visionneuse actuelle, par variantes : fidèle à la boutique. **Choisie par Mehdi.**

## Hors sujet

Le back-office, la route `/couleurs` (gardée pour ne casser aucun lien), les pastilles de couleur de l'affiche d'une série.
