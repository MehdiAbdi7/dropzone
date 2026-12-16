# Quatre comptes pour la version en ligne (16/12)

## Pourquoi
Le magasin garde son logiciel de caisse, et le back-office sert à l'en ligne, au stock et à l'atelier. Les anciens rôles ne
correspondent plus à l'équipe. Le PC de la caisse est accessible à tous les vendeurs : il ne doit ni montrer l'argent du
magasin, ni permettre de toucher au catalogue ou aux réglages.

**Échec si** : un compte autre que le Gérant peut lire un prix d'achat ou un bénéfice, même dans les données reçues ; ou un
client venu retirer sa réservation ne peut pas être servi au comptoir.

## Les comptes
| Compte | Rôle existant réutilisé | Ce qu'il fait |
|---|---|---|
| Gérant (les patrons) | `admin` | Tout. Seul à voir les prix d'achat, les prix de reprise et les bénéfices |
| Magasin (PC de la caisse) | `store_manager` | Comptoir et réparations |
| Commandes | `order_manager` | Livraisons et réservations |
| Technicien | `technician` | Une seule page : réparations, pièces, reprises |

`seller` n'est plus proposé dans Comptes. Les anciens comptes sont désactivés par le Gérant, pas supprimés.

## Règle commune
Hors Gérant, le serveur n'envoie **jamais** un prix d'achat, un prix de reprise, un coût de remise en état, une perte, une
marge ni un bénéfice, et refuse qu'on en saisisse un. Le code des prix d'achat ne débloque plus rien pour eux. Le
technicien perd donc aussi le prix d'achat des pièces.

Seule exception : la valeur d'un téléphone repris apparaît sur la vente d'échange elle-même (le Magasin la saisit, et elle
est écrite sur le ticket du client). La liste des reprises, elle, ne la montre qu'au Gérant.

## Magasin
- Fait : vente, échange, tickets et garanties, réparations (recevoir et rendre), consulter produits, prix de vente et stock.
- Ne fait pas : ajouter, modifier ou supprimer un article (arrivages compris) ; modifier ou supprimer une vente ; comptes,
  réglages, personnalisation.
- Livraisons et réservations : ni page, ni badge, ni notification. Un geste « Remettre une réservation » : saisir son numéro,
  voir l'article et le reste à payer, remettre et encaisser.
- Ventes : la liste des ventes **du jour** seulement, pour rouvrir un ticket. Ni total, ni graphique, ni autre date.

## Commandes
Fait les livraisons et les réservations (dont la saisie d'une commande par téléphone). Consulte le reste du comptoir, les
réparations et les produits.

## Technicien
- Une seule page à trois onglets : Réparations, Pièces, Reprises. Ni tableau de bord, ni barre du bas, ni autre section.
- Réparations : comme aujourd'hui (créer la fiche du client qui dépose son téléphone, pièces posées, main-d'œuvre, prix
  client négociable, devis, étapes jusqu'à Prêt). Rendre l'appareil reste au Magasin.
- Pièces : consulter, avec le prix de vente et le stock. Ni créer, ni modifier, ni arrivage, ni supprimer.
- Reprises : contrôler l'appareil (fiche d'état) et y poser des pièces. Poser une pièce ne lui montre aucun coût.

## Page Pièces : smartphones et ordinateurs portables
Le magasin a aussi des pièces de PC. La page sert au Technicien (consulter) et au Gérant (créer et tenir le stock).

- Premier choix, en haut : **Smartphones** ou **Ordinateurs portables**. Tout ce qui suit ne montre que ce type.
- Chaque type a **ses** catégories de pièces. Proposées pour les portables : Écran, Batterie, Clavier, Chargeur, Mémoire RAM,
  Disque SSD, Ventilateur, Charnières. Le Gérant les modifie.
- Une barre de recherche (nom de la pièce ou appareil) qui garde le curseur pendant la saisie, puis les catégories en
  boutons avec leur nombre, puis En stock / Épuisées / Toutes.
- Une ligne par pièce : nom, état (neuve ou récupérée, d'origine ou compatible), appareils, prix de vente, stock.
- Le parcours « Par appareil » (marque, série, modèle) reste, limité au type choisi. Une pièce sans appareil précis (une
  barrette de RAM) reste trouvable par la liste.
- Sur téléphone : une colonne, aucun défilement de côté, à 320 px compris.

Base de données : une colonne en plus, le type, sur les catégories de pièces. Les catégories actuelles deviennent
« Smartphones ». Ajout seul : le projet complet, qui partage la base, continue de fonctionner.

## Approches
| | Principe | Contre |
|---|---|---|
| **A, retenue** | Réutiliser les rôles existants et resserrer leurs droits (table du serveur, menus) | Les noms internes ne disent plus exactement le métier |
| B | Créer de nouveaux rôles | Migration d'une base partagée avec le projet complet, pour le même résultat |

Pour les comptes, aucune migration (la seule est celle de la page Pièces). Les droits sont dans le code de la version en ligne : le projet complet n'est pas modifié. Les comptes,
eux, sont dans la base partagée.

## Décisions prises par Claude, à corriger au besoin
- **Démonter une reprise et la mettre en vente restent au Gérant** : le démontage demande un prix d'achat par pièce, et la
  mise en vente ajoute un article.
- Seul le Gérant crée, modifie et réapprovisionne les pièces (le Magasin les consulte).
- La page Clients est fermée au Magasin ; la recherche d'un client pendant une vente reste.

## Ordre
1. Droits côté serveur et coûts (avec les tests de chaque rôle).
2. Écrans : menus, page Technicien, ventes du jour, « Remettre une réservation ».
3. Page Pièces par type d'appareil (sauvegarde de la base avant la migration).
4. Le Gérant désactive les anciens comptes et crée les nouveaux.
