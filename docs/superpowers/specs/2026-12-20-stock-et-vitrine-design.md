# Stock et Vitrine : deux onglets, deux métiers

Date : 20/12/2026. Suite de la page Produits unique (même branche `feat/stock-bas`).

## Pourquoi

La fiche d'un produit mélangeait deux métiers : la **vitrine** (photos, nom, description, caractéristiques, photos par
couleur), faite une fois par modèle, et le **stock** (variantes, prix, quantités, références, arrivages, occasions),
touché tous les jours. Pour ajouter du stock on traversait la vitrine, et la fenêtre d'une variante mélangeait les deux.
Mehdi : « tout est chamboulé », « rien n'est bien ordonné ».

## Décisions

- **Onglets** : Produits et stock › `Stock` | `Vitrine` | `Reprises`.
- **Stock** (la page Produits actuelle) : liste, fenêtre du stock, fenêtre de la variante par-dessus. La fenêtre d'une
  variante ne garde que le stock : options, prix, prix d'achat (par `CostInput`), quantité, références, cadeaux ; pour une
  occasion sa fiche d'état et sa vidéo. La « Photo en <couleur> » part dans la Vitrine.
- **« + Ajouter »** dans Stock, deux choix :
  1. *Du stock à un produit existant* : chercher le produit, puis la fenêtre « nouvelle variante ».
  2. *Un nouveau produit* : choisir le modèle (ou le type pour un accessoire) ; le produit prend le nom du modèle, puis
     la fenêtre de sa première variante s'ouvre.
- **Brouillon ou en ligne** : choisi dans la fenêtre de chaque variante créée ou ajoutée (sélecteur « Publiée /
  Brouillon » du pied). Le statut du produit n'existe plus côté écran depuis le 23/11 : c'est celui des variantes.
- **Description facultative** à l'API : un produit se crée depuis le Stock sans texte ; la Vitrine le signale.
- **Vitrine** : réservée à l'admin (lecture et modification). Une grille des produits avec leur photo et ce qui manque
  (« 2 photos manquantes », « sans description ») ; un produit ouvre sa fiche, réduite à quatre blocs qui ouvrent chacun leur
  fenêtre : Photos, Nom et description, Caractéristiques, Couleurs et leurs photos. Une seconde partie, « Logos et
  séries », reprend les logos des marques et les couvertures des séries (sorties de la Personnalisation). « Changer le modèle » et « Voir sur la boutique » y vont. Plus de tuiles
  Neuf scellé et Occasion.
- **Liens croisés** : « Voir le stock » dans la Vitrine, « Voir la vitrine » dans la fenêtre du stock (admin seulement).
- **Supprimer un produit** : dans Stock, à stock zéro seulement (comme aujourd'hui).

## Approches écartées

- Des onglets Stock | Vitrine *dans* une même fiche : moins de travail, mais la page reste mêlée et le vendeur traverse
  la vitrine pour ajouter du stock.

## Contraintes

- Aucune migration de base : les champs existent (statut du produit et des variantes, photos du modèle par couleur).
- Droits : le serveur ne change pas (toute écriture produit reste admin) ; l'onglet Vitrine est caché aux autres rôles,
  côté menu et côté route.
- Les accessoires enregistrent leurs versions ensemble : leur ajout de stock garde ce comportement.
- Vérifié sur PC et sur téléphone avant la PR ; KISS, DRY, YAGNI.
