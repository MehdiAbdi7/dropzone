# Pièces des reprises, droits du technicien, tableau de bord (14/12)

## Pourquoi

« Utiliser une pièce » et « Démonter pour pièces » n'offraient qu'une liste déroulante de toutes les pièces : pas de
catégorie, pas de recherche, aucun lien avec l'appareil repris.

## Décidé avec Mehdi

- Une liste de pièces comme aux réparations : catégories, recherche, stock, « Pour cet appareil » d'abord.
- Utiliser une pièce : on choisit puis on confirme (elle ne se retire plus). Son prix d'achat s'ajoute au coût de
  l'appareil, affiché sur la carte de la reprise, derrière le code.
- Démonter : on touche la catégorie, puis les pièces ; une pièce absente se crée avec son nom et son prix de revente
  (achat 0 DA, liée à l'appareil démonté), dans la même transaction que le démontage.
- Le technicien a la page Reprises en entier, mise en vente comprise. Il peut donc aussi ajouter une valeur de liste.
- Le responsable magasin a le même tableau de bord que le Gérant. Le bénéfice reste derrière le code.

## Approches

1. **Retenue** : sortir la liste des réparations dans `PartPicker`, partagé par les trois écrans.
2. Une liste à part pour les reprises : code copié.
3. Garder la liste déroulante, groupée par catégorie : reste peu pratique sur téléphone.
