# Compte client : thème gardé et suppression

Date : 02/12/2026. Statut : validée.

## Pourquoi

Le choix clair ou sombre ne vit que dans le navigateur, et un client ne peut pas supprimer son compte.

## Thème

- `users.theme` : `light`, `dark` ou vide (jamais choisi : le navigateur garde le sien). Migration additive.
- Changé par `PATCH /auth/me`, depuis « Apparence » dans Mon profil ou depuis le bouton lune quand on est connecté. Pour tous les comptes.
- Appliqué à la connexion, et à chaque visite d'un navigateur resté connecté. Le navigateur garde sa copie (`localStorage`) : la page
  s'affiche dans la bonne couleur sans attendre l'API. Un repère « un compte est connecté ici » évite de demander le profil aux visiteurs.

## Suppression du compte

- Mon compte > Mon profil, « Supprimer mon compte », confirmation avec le mot de passe. `DELETE /auth/me` : clients seulement.
- Le compte est effacé (il quitte la page Clients), les demandes en attente de son email aussi, le cookie est retiré, le client arrive sur la
  connexion. L'email redevient libre.
- Les commandes restent, avec le nom, le téléphone et l'adresse saisis ; elles ne sont plus liées à un compte. Une commande en cours ne
  bloque pas : elle se suit sur la page Suivi.

## Approches

Effacer la ligne (retenue) plutôt que désactiver et anonymiser : le client attend que son compte disparaisse, et les commandes portent déjà
ce dont le magasin a besoin.

## Tests

API : thème gardé, rendu à la connexion, valeur refusée ; suppression, mauvais mot de passe, rôles refusés, commandes gardées, page Clients.
Front : la logique pure. Écran sur téléphone et ordinateur.
