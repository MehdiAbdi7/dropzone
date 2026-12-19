# Accessoires : le parcours des autres catégories, en plus court (19/12)

## Pourquoi
La page Accessoires doit ressembler aux autres catégories (bandeau d'étapes), sans rallonger l'achat.
Elle doit aussi mieux défiler sur téléphone (coupures et fond noir au défilement rapide).

## Approches
- **A, choisie** : Catégorie (déjà faite), Type, Article. Rapide, peu de code. Le modèle du téléphone (coques) reste dans la fenêtre d'achat.
- B : une étape « ton téléphone » pour les coques et incassables. Demande des compatibilités complètes.
- C : marque, série, modèle comme les téléphones. Trop long pour peu d'articles.

## Ce qui change
- `JourneyBar` (celui des appareils) remplace le fil d'Ariane sur la page Accessoires.
  - Choix du type : « Étape 2 sur 3 ». Liste d'un type : « Étape 3 sur 3 », retour vers les types.
  - Les étapes faites permettent de changer de catégorie ou de type, comme ailleurs.
- `journey.ts` : une fonction `accessoryJourney`, testée, avec les étapes catégorie, type, article.
- Un seul type dans le catalogue : pas d'étape Type (comme aujourd'hui, la liste s'affiche directement).
- Mobile seulement, sur cette page : néons sans pulsation, photos des cartes sans double `drop-shadow`
  (une ombre ovale sur le socle à la place).

## Précision de Mehdi (19/12, pendant le code) : le même affichage que les autres catégories
- Titre et sous-titre à gauche, même conteneur et même fond que les pages d'appareils (les néons plein écran du
  téléphone sont retirés, ce qui remplace l'arrêt de leur pulsation).
- La capsule garde la recherche et ajoute « Type » dès le choix du type.
- Les types sont des affiches comme les séries (`series-card`), avec le nombre d'articles, sans « dès X DA ».

## Ce qui ne change pas
Les cartes d'articles, la recherche, les filtres Marque et Trier, la fenêtre d'achat, les adresses (`?type=`), l'API et la base.

## Vérification
Tests de `journey.ts`, capture mobile et ordinateur, puis essai par Mehdi sur son téléphone (lui seul peut
confirmer que les coupures ont disparu). Le site doit rester utilisable avec une réponse d'API ancienne en mémoire.
