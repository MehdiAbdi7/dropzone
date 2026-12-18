# Étape « Neuf ou occasion » après le choix du modèle (18/12/2026)

## Intention

Aujourd'hui, un smartphone arrive directement sur la page `/couleurs`, où le client fait trois choses sur le même écran : choisir Neuf ou Occasion (sélecteur en haut), choisir la couleur, puis les variantes. Pour Mehdi, c'est trop sur une seule page. Il veut une étape à part, qui ne pose qu'une question : neuf ou occasion ? Ensuite seulement, la suite.

C'est un retour à ce qui existait avant le 29/11 (commit `d1aed94`, qui avait fusionné l'état dans la page des couleurs), avec une différence : l'écran d'état dit clairement quand un état n'a pas de stock.

## Objectifs

- Après le choix du modèle, tout appareil affiche l'écran d'état : deux grandes cartes, Neuf scellé et Occasion.
- Un état sans stock est indiqué clairement sur cet écran (carte grisée, barrée, avec une phrase).
- **Smartphones (modèle à couleurs)** : écran d'état, puis le choix de la couleur dans l'état choisi, puis les variantes quand il y en a plusieurs (les offres), comme aujourd'hui.
- **PC et tablettes** : écran d'état, puis directement leurs variantes dans l'état choisi. Pas de couleurs, comme aujourd'hui.
- Un modèle sans couleurs garde son écran d'état puis sa fiche : inchangé.

## Hors périmètre

- La fiche finale, le panier, la commande, le back-office.
- Les accessoires (vendus neufs, pas d'étape d'état).
- L'apparence de la visionneuse de couleurs et de celle des variantes, hors le retrait du sélecteur.

## À ne jamais faire

- Un lien existant (story Instagram, pastille de couleur d'une série) ne doit jamais tomber sur une page vide ni perdre sa couleur ou sa variante.
- Ne pas ajouter d'étape aux accessoires.

## Approches envisagées

- **A (choisie par Mehdi)** : réutiliser l'écran d'état qui existe déjà (`ChoicePoster` et `conditionColumns`) pour tous les appareils. La page `/couleurs` s'ouvre dans l'état de l'adresse (`?etat=`), figé, sans sélecteur. Presque tout le code existe, et les liens qui portent déjà un état continuent de marcher.
- B : deux vraies pages `/neuf` et `/occasion`. Même résultat, deux pages à maintenir. Écartée.
- C : tout sur `/couleurs`, avec l'état comme premier écran interne. L'adresse ne change pas, donc le bouton retour et la barre d'étapes perdent leur sens. Écartée.

## Le comment, tel que décidé

Décisions de Mehdi :
- Approche A.
- PC et tablettes : après l'état, directement les variantes (pas de couleurs).

Mes choix (à corriger) :
1. `/produits/[slug]` n'est plus redirigé vers `/couleurs` pour les appareils à visionneuse : il montre l'écran d'état pour tous les appareils.
2. Les cartes mènent à `/produits/[slug]/neuf` et `/occasion`, qui redirigent déjà vers `/couleurs?etat=neuf|occasion` pour les modèles à visionneuse.
3. `/couleurs` lit l'état dans l'adresse et le garde fixe. Le sélecteur Neuf / Occasion est retiré des deux visionneuses (`ColorViewer`, `VariantExplorer`).
4. Une adresse `/couleurs` sans `etat` et sans `variante` renvoie vers l'écran d'état (redirection dans `proxy.ts`, sans flash). Une adresse avec `variante` ou `etat` (lien de story, pastille de couleur d'une affiche de série) saute l'étape. **Écart assumé** : une couleur présélectionnée (`apercu`, ancien `?couleur=`) est perdue, la pastille de couleur d'une affiche de série mène à la page du modèle (YAGNI : garder la couleur demandait de rendre la page du modèle dépendante de l'adresse, donc plus préparable d'avance).
5. Parcours (`journey.ts`) : l'étape « État » existe pour tous les appareils, avant l'étape finale. Les libellés de l'étape finale ne mentionnent plus l'état (par exemple « Couleur et offres » pour les smartphones, « Votre appareil » pour PC et tablettes). La barre compte une étape de plus pour ces appareils, et le compte ne change pas en route (les parcours de la catégorie et de la série incluent déjà l'étape).
6. Pour changer d'état plus tard : le bouton retour et l'étape « État » de la barre. Pas de nouveau sélecteur.

## Laissé au constructeur

- Où se fait la redirection du point 4 : la page `/couleurs` lit l'adresse côté navigateur pour pouvoir être préparée d'avance (`ColorsFromAddress`), donc la redirection se fait plutôt dans `proxy.ts` (qui gère déjà les liens de story) ou côté client.
- Le texte exact de l'état sans stock : le texte actuel est « Aucun neuf scellé en stock » et « Aucune occasion en stock ». Vérifier à l'écran qu'il ressort assez, sinon ajouter un badge.
- Les tests à mettre à jour : `journey.test.ts`, `colorViewerRules.test.ts`, les tests de la visionneuse des variantes et ceux des colonnes de choix.
- À vérifier à l'écran : mobile et ordinateur, un smartphone à couleurs, un PC, un modèle sans couleurs, un modèle sans neuf, un modèle sans occasion.

## Ajouts demandés en cours de route (18/12)

- Les cartes disent combien il y a de neufs et d'occasions disponibles.
- Dans la visionneuse de couleurs des smartphones : plus de flèches ni de glissement, seules les puces de couleur changent la couleur.
- Tout ce qui touche au budget est vert (note « hors budget », mentions sur les cartes, fenêtre de réglage).
