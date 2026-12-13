# Rôle Responsable magasin et prix d'achat protégés par le serveur (13/12)

## Pourquoi
Le compte admin est celui du patron de DropZone (le « Gérant ») seul, jamais au magasin. Mehdi aura le compte Responsable magasin. Le magasin a besoin d'un compte qui retrouve tout pour servir
un client, sur un écran toujours connecté. S'il est volé ou piraté, il ne doit ni livrer les prix d'achat ni permettre de
prendre le contrôle. Le sensible : les prix d'achat et les informations des clients.

## Approches
| | Principe | Contre |
|---|---|---|
| A, masquage (aujourd'hui) | le prix arrive sur l'appareil, l'écran le cache | lisible sans le code par qui sait regarder les données |
| **B, choisie par Mehdi** | le serveur n'envoie un coût qu'après le bon code | plus de travail, et rien à voir sans réseau |

## Les rôles
La consultation du 04/12 reste : chaque employé peut regarder les pages qu'il voit déjà, mais ne modifie que les siennes.

| Rôle | Modifie | Change par rapport à aujourd'hui |
|---|---|---|
| **Gérant** (le compte admin, renommé à l'écran) | tout ; seul à changer le code | rien, à part le nom |
| **Responsable magasin** (nouveau) | tout le travail du magasin ; consulte tout l'Historique | nouveau |
| Vendeur | comptoir (vente, échange, caisse, facture), saisie d'une commande par téléphone, remise d'une réparation et remplacement sous garantie | perd les réglages (horaires, pause des commandes, réglages de facture) |
| Responsable des commandes | les commandes qui arrivent : confirmer, expédier, encaisser, imprimer | perd la vente, l'échange, la caisse et les réglages ; les consulte seulement |
| Technicien | ses réparations et ses pièces | rien |

**Pages sensibles**, fermées même en consultation aux autres employés : Historique (Gérant et Responsable magasin) ;
Dépenses et Réglages (Gérant seul, horaires et pause des commandes en ligne compris) ; Personnalisation (Gérant et
Responsable magasin : les photos du socle de l'accueil et des catégories).

## Le Responsable magasin
- Créé par le Gérant dans Comptes, connexion par mot de passe.
- **Ne peut pas** : comptes et mots de passe, code, Réglages, Dépenses, bénéfice net (il dévoilerait les dépenses),
  supprimer une commande, un produit, un client, une marque, une série ou un modèle.
- Voit le prix d'achat et le bénéfice de l'Historique après le code, que le Gérant lui donne.
- L'API reste fermée par défaut : une route non listée reste au Gérant.
- Sa session se renouvelle quand l'écran sert. Désactiver le compte la coupe.

## Les coûts (prix d'achat, marge, bénéfice)
- Concerne tous les rôles sauf le Gérant : Responsable magasin, responsable des commandes, vendeur, technicien (pièces).
  Rien ne change pour le Gérant.
- Sans code : le serveur retire les coûts de **toutes** les réponses, y compris la recherche de produits.
- Le bon code (POST /cost-pin/verify) rend un laissez-passer signé, lié au compte et au code en cours, valable
  30 secondes. L'écran redemande les données avec lui, puis les oublie.
- Sans laissez-passer, un coût envoyé par ces rôles est ignoré : enregistrer une fiche n'efface jamais un prix d'achat.
- Aucun code réglé : ces rôles ne voient aucun coût (aujourd'hui, ils les voient tous).
- Essais : 5 ratés par quart d'heure (existant), plus 20 par jour et par compte.
- L'empreinte hors ligne du code n'est plus donnée qu'au Gérant, et les copies hors ligne des autres rôles ne
  contiennent plus de coûts.

## Hors sujet
Code à plus de 4 chiffres, journal des consultations, double authentification du personnel.

## Ordre
1. Le rôle Responsable magasin et les droits de chaque rôle (migration, table des droits, menus, Comptes).
2. La protection des coûts.

Le compte Responsable magasin ne se crée au magasin qu'après l'étape 2.

## Décisions prises par Claude, à corriger au besoin
- Les 30 secondes, la limite par jour, aucun coût sans code réglé, le renouvellement de session.
- Retirer une variante dans une fiche produit reste permis au Responsable magasin (travail courant).
