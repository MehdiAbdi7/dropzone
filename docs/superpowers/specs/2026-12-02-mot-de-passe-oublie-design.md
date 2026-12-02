# Mot de passe oublié

Date : 02/12/2026. Statut : validée et réalisée.

## Pourquoi

Un client qui oublie son mot de passe est bloqué : aucun lien, et le changement par l'admin a été retiré le 18/11.

## Objectifs

- Choisir un nouveau mot de passe avec un code à 6 chiffres reçu par email.
- Une adresse sans compte est signalée tout de suite à l'écran (décision du 02/12, après la mise en ligne).
- Un changement coupe les sessions ouvertes et prévient le propriétaire.

Hors sujet : double authentification, récupération par téléphone, changement des règles de mot de passe.

## Approches

| Option | Pour | Contre |
|---|---|---|
| **Code à 6 chiffres (retenue)** | même parcours que l'inscription, code lié au navigateur qui demande, mail lisible sur un autre appareil | quelques gestes de plus |
| Lien par email | un geste de moins | jeton dans l'adresse de la page, qui a le lien change le mot de passe, nouvelle mécanique |

## Parcours

1. `/connexion` : lien « Mot de passe oublié ? » vers `/mot-de-passe-oublie`.
2. L'email, puis « Recevoir un code ».
3. Un seul écran : le code, le nouveau mot de passe (avec l'œil, 8 à 72 caractères), « Changer mon mot de passe ». « Renvoyer un code »
   avec compte à rebours, « Changer d'adresse », rappel des indésirables. Un rechargement garde cet écran (`sessionStorage` : identifiant
   et email seulement).
4. Réussite : la personne est connectée et arrive sur sa page (`homeFor(role)`).

## API

| Route | Entrée | Réponse |
|---|---|---|
| `POST /auth/password/forgot` | `email` | 202 `{ resetId, resendIn }` |
| `POST /auth/password/forgot/resend` | `resetId` | 200 `{ resendIn }` |
| `POST /auth/password/reset` | `resetId`, `code`, `newPassword` | 200, le compte et un cookie neuf |

Le code et le mot de passe partent dans la même requête : pas de second jeton entre deux étapes.

## Qui peut

**Les clients seulement** (revu le 02/12 après la mise en ligne). Les adresses des comptes du personnel sont choisies par l'admin, parfois
inventées : leur vrai propriétaire aurait pu prendre le compte. Les administrateurs et les comptes désactivés sont exclus aussi.

Le mot de passe du personnel est donné et changé par l'admin seul (page Comptes) : `PATCH /auth/password` leur est refusé. Un admin qui a
oublié le sien passe par `npm run create-admin` (accès au serveur).

## Données et sécurité

- Table `password_resets` : `id` (UUID au hasard), email, empreinte du code (vide si la personne n'y a pas droit), expiration, essais, date.
  Lignes effacées après 24 heures.
- Mêmes règles que l'inscription : code lié au navigateur, HMAC, 10 minutes, 5 essais comptés avant comparaison, usage unique.
- Les limites d'envoi sont **communes** avec l'inscription (60 s, 5 par heure et par email, 400 par jour). La réservation d'envoi passe dans un
  fichier partagé. Limites par IP : demande 10 par heure, renvoi 10 par heure, essais 20 par quart d'heure.
- Adresse sans compte client (inconnue, personnel ou désactivé) : 404 « Aucun compte client n'est lié à cet email sur notre site. »,
  la même réponse dans tous les cas pour ne pas désigner les comptes du magasin, et aucun email ne part. Le prix assumé : on peut savoir si
  une adresse est celle d'un client, la limite par IP freine les essais en série. L'inscription, elle, ne le dit toujours pas.
- Le droit est revérifié au moment de changer. Un seul message pour tout échec : « Code incorrect ou expiré ».
- Réussite : nouveau hash, `tokenVersion` augmenté (autres appareils déconnectés), toutes les demandes de cet email effacées, email
  « votre mot de passe a changé ». Si ce dernier email ne part pas, le changement reste fait.
- Limite connue : quelqu'un peut épuiser les 5 envois par heure d'une adresse qui n'est pas la sienne.

## Tests

API (base locale `.env.test`) : le client, chaque rôle du personnel, un compte désactivé ou inconnu (réponses identiques) ; code faux, expiré, rejoué, 6e essai,
essais et bons codes simultanés ; renvoi trop tôt et 6e envoi ; limites communes avec l'inscription ; mot de passe trop court ou trop long ;
anciennes sessions refusées ; email de confirmation en échec. Front : la logique pure. Puis types, lint, build et essai à l'écran sur
téléphone et ordinateur.

## Mise en ligne

Une migration additive (une table). Sauvegarde Neon avant la fusion. Aucune nouvelle variable. Essai réel en ligne ensuite.
