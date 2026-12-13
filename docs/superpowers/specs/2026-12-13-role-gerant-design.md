# Rôle Gérant et prix d'achat protégés par le serveur (13/12)

## Pourquoi
Le compte admin est celui du patron seul, jamais au magasin. Le magasin a besoin d'un compte qui retrouve tout pour servir
un client, sur un écran toujours connecté. S'il est volé ou piraté, il ne doit ni livrer les prix d'achat ni permettre de
prendre le contrôle. Le sensible : les prix d'achat et les informations des clients.

## Approches
| | Principe | Contre |
|---|---|---|
| A, masquage (aujourd'hui) | le prix arrive sur l'appareil, l'écran le cache | lisible sans le code par qui sait regarder les données |
| **B, choisie par Mehdi** | le serveur n'envoie un coût qu'après le bon code | plus de travail, et rien à voir sans réseau |

## Le rôle Gérant
- Créé par l'admin dans Comptes, connexion par mot de passe comme le reste du personnel.
- **Peut** : tout le travail du magasin (comptoir, commandes, caisse, produits et stock, reprises, atelier, clients),
  tout l'Historique, réimprimer les documents, voir le bénéfice après le code.
- **Ne peut pas** : comptes et mots de passe, réglages et code (lecture de ce qu'il faut pour les documents seulement),
  Dépenses, bénéfice net (il dévoilerait les dépenses), supprimer une commande, un produit, un client, une marque,
  une série ou un modèle.
- L'API reste fermée par défaut : une route non listée reste à l'admin.
- Sa session se renouvelle quand l'écran sert. Désactiver le compte la coupe.

## Les coûts (prix d'achat, marge, bénéfice)
- Concerne tous les rôles sauf l'admin : Gérant, responsable des commandes, vendeur, technicien (pièces).
  Rien ne change pour l'admin.
- Sans code : le serveur retire les coûts de **toutes** les réponses, y compris la recherche de produits.
- Le bon code (POST /cost-pin/verify) rend un laissez-passer signé, lié au compte et au code en cours, valable
  30 secondes. L'écran redemande les données avec lui, puis les oublie.
- Sans laissez-passer, un coût envoyé par ces rôles est ignoré : enregistrer une fiche n'efface jamais un prix d'achat.
- Aucun code réglé : ces rôles ne voient aucun coût (aujourd'hui, ils les voient tous).
- Essais : 5 ratés par quart d'heure (existant), plus 20 par jour et par compte.
- L'empreinte hors ligne du code n'est plus donnée qu'à l'admin, et les copies hors ligne des autres rôles ne
  contiennent plus de coûts.

## Hors sujet
Code à plus de 4 chiffres, journal des consultations, double authentification du personnel.

## Ordre
1. Le rôle Gérant (migration, table des droits, menus, Comptes).
2. La protection des coûts.

Le compte Gérant ne se crée au magasin qu'après l'étape 2.

## Décisions prises par Claude, à corriger au besoin
- Les 30 secondes, la limite par jour, aucun coût sans code réglé, le renouvellement de session.
- Retirer une variante dans une fiche produit reste permis au Gérant (travail courant).
