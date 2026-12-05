# Accessoires au back-office : liste sur téléphone et formulaire propre

Date : 5 décembre 2026. Statut : à valider.

## Pourquoi

- Sur téléphone, la page d'un type d'accessoires montre une carte par ligne avec une photo carrée pleine largeur : la liste est beaucoup trop longue.
- La création d'un accessoire passe par le formulaire des appareils : chemin long (tuile, liste, fenêtre à onglets), champs sans rapport avec le type (une coque propose « Puissance »), une fenêtre par version, aucun prix commun.

Succès : le gérant crée une coque pour deux séries d'iPhone en deux couleurs sans ouvrir une seule fenêtre de variante, depuis son téléphone.

## Approches

| Approche | Pour | Contre |
|---|---|---|
| A. Retouches (liste compacte, champs filtrés) | rapide | une fenêtre par version reste |
| **B. Formulaire propre aux accessoires, avec génération des versions (choisie)** | règle le vrai problème | plus de code à tester et à expliquer |
| C. Assistant en étapes | guidé la première fois | lent pour modifier un prix |

## Périmètre

Dedans : la liste d'un type d'accessoires, la création et la modification d'un accessoire, la référence proposée (« Proposer ») pour tous les produits.

Dehors : les formulaires des smartphones, tablettes et PC (lots suivants), une photo par couleur d'accessoire (demande une migration), les données en ligne (copies de test, accent du type « Ècouteurs »), à corriger à la main.

## Liste d'un type (téléphone, sous 640 px)

- Une ligne par produit : vignette 56 px, nom sur deux lignes au plus, « Dès X DA · N versions », stock (ou « Rupture »), badge « Brouillon ».
- Toute la ligne ouvre la fiche. « Supprimer » ne reste que dans la fiche et sur les cartes d'ordinateur.
- En haut : « + Ajouter », recherche par nom, filtres par marque avec leur nombre.
- À partir de 640 px : la grille actuelle.

## Formulaire d'un accessoire (une seule page, création et modification)

1. **Présentation** : nom, description, photo. Type et marque rappelés, avec « Changer ».
2. **Quel modèle de formulaire ?** Coque, Verre, Bloc chargeur, Câble, Pack, Autre. Prérempli d'après le nom du type, modifiable. Chacun coche ses axes :

| Modèle | Axes cochés au départ |
|---|---|
| Coque | Modèle, Couleur |
| Verre | Taille de l'écran |
| Bloc chargeur | Puissance |
| Câble | Longueur (Courant disponible) |
| Pack | Puissance, Câble |
| Autre | aucun (une seule version) |

   « + Ajouter un choix » propose les autres listes des accessoires. En modification, les axes cochés sont ceux des variantes existantes.
3. **Les valeurs de chaque axe**, en puces avec recherche et ajout (`ChoicePicker`).
   - Modèle : téléphones du catalogue, avec « cocher toute la série ». Les cocher remplit aussi la compatibilité du produit.
   - Taille de l'écran : chaque version reçoit les téléphones de sa taille, ajustables.
4. **Prix et stock pour toutes** : prix de vente, stock, prix d'achat (via `CostInput`).
5. **Les versions** : toutes les combinaisons, en lignes (libellé, prix, stock modifiables sur place). Une ligne se retire (un pack qui n'existe pas) ou s'ouvre pour ses détails (`VariantEditor` : référence, garantie, brouillon, cadeaux, photos et vidéo, arrivage).
6. **Options avancées**, repliées : caractéristiques, garantie commune.
7. Une barre fixe en bas : ce qui manque, puis « Créer » ou « Enregistrer ».

## Règles

- Ajouter une valeur ajoute seulement les combinaisons manquantes. Les versions existantes gardent leur identifiant, prix, stock et référence.
- Décocher une valeur retire les versions pas encore enregistrées. Pour des versions enregistrées, une confirmation dit combien seront retirées.
- Une version retirée à la main n'est pas recréée tant qu'on n'ajoute pas de valeur qui la concerne.
- « Prix et stock pour toutes » remplit les champs vides. Un bouton « Appliquer à toutes » écrase, après confirmation.
- 120 versions au plus (limite de l'API), signalée avant l'envoi.
- Signalés avant l'envoi : nom, description, prix, stock, référence.
- Références générées seules, uniques dans le produit : valeurs complètes, raccourcies à 40 caractères, suffixe numéroté en cas de doublon. Un doublon avec un autre produit reste signalé par l'API.
- Consultation (`useCanEdit`) : tout se lit, rien ne s'écrit.

## Technique

- Nouveau composant pour `kind === "accessory"`, choisi par `ProductForm` ; même `ProductDraft`, même `bodyFromDraft`, même route.
- La logique (combinaisons, fusion, références, manques) en fonctions pures, écrites tests d'abord.
- Aucune migration. Un ajout à l'API : la série de chaque modèle dans la liste des modèles, pour « cocher toute la série ». Serveur à mettre en ligne avant le front ; sans série reçue, les modèles restent cochables un par un.
- Vérification à l'écran sur téléphone avec une base locale ou une API simulée, jamais sur Neon.

## Choix laissés à la construction

Libellés exacts, découpage des fichiers, présentation des lignes sur ordinateur.

## Lots suivants (non conçus)

1. Neuf des smartphones et tablettes : le même générateur (couleur, stockage).
2. Occasions (téléphones, tablettes, PC) : saisie sur une page et « Dupliquer ».

## Révision du 05/12 : des lignes et des fenêtres

La page unique est rejetée après essai : interminable avec beaucoup de versions, et trop de pastilles affichées d'un coup.
Approuvé sur maquette, sur téléphone comme sur ordinateur :

- La fiche ne montre que des lignes compactes, toutes visibles à l'arrivée. Un clic ouvre une fenêtre. Les fiches des
  appareils prennent les mêmes lignes, sans titres de groupes ni phrases d'explication.
- Accessoire : Photos, Nom et description, Type et marque, Choix, Prix et stock, Plus (garantie, compatibilité,
  caractéristiques).
- « Choix » : le modèle de formulaire et l'ajout d'un choix dans des listes déroulantes, puis une ligne par choix. Les
  modèles se prennent par série : une recherche et les séries, puis les cases de la série ouverte.
- « Prix et stock » : les champs communs, puis les versions groupées par leur premier choix quand deux choix ont plusieurs
  valeurs ; sinon la liste directe. Un groupe a ses propres champs communs.
- La génération des versions, les confirmations de retrait et le « Enregistrer » unique ne changent pas.
