# Authentification : œil sur les mots de passe et inscription validée par code

Date : 02/12/2026. Statut : validée et réalisée.

## Pourquoi

L'inscription crée un compte et connecte tout de suite, sans prouver que l'email appartient à la personne. Elle répond aussi
« Un compte existe déjà avec cet email », ce qui permet de savoir qui est inscrit.

## Objectifs

- Afficher ou cacher chaque champ mot de passe.
- Un compte client n'existe qu'après la saisie du code reçu par email.
- Toutes les adresses sont acceptées (Gmail, Outlook, Hotmail, Yahoo, adresse d'entreprise…) : Gmail ne sert qu'à **envoyer** le code,
  aucune liste de domaines autorisés côté client.
- Renvoi du code, avec des limites.
- Aucune réponse ne dit si un email a déjà un compte, à l'inscription comme à la connexion.
- 100 % gratuit, et peu de gestes pour le client.

Hors sujet : mot de passe oublié, double authentification, connexion Google, vérification du téléphone.

## Approches

**Envoi des emails.** L'API est sur Render gratuit, qui bloque les ports SMTP : il faut envoyer par HTTPS.

| Option | Pour | Contre |
|---|---|---|
| **API Gmail (retenue)** | gratuite, expéditeur Gmail réel (bien meilleure arrivée en boîte de réception), environ 500 envois par jour | réglage Google Cloud à faire une fois |
| Brevo sans domaine | réglage plus court, 300 par jour | expéditeur remplacé par une adresse Brevo, risque de spam |
| Domaine + Brevo ou Resend | le plus professionnel | payant |

L'envoi tient dans une seule fonction (`sendMail`) : changer de service plus tard ne touche pas au reste.

**Inscription en attente.** Une table à part (retenue) plutôt qu'une colonne `emailVerifiedAt` sur `users` : la table `users` ne contient
que des comptes valides, aucun filtre à ajouter ailleurs, et les comptes existants ne changent pas.

## Parcours du client

1. Formulaire d'inscription (les mêmes champs qu'aujourd'hui, avec l'œil sur le mot de passe).
2. Écran « Entrez le code envoyé à x@y.com » : un seul champ de 6 chiffres (collage et saisie automatique du téléphone), envoi dès le
   sixième chiffre, rappel de regarder les indésirables, « Renvoyer un code » avec compte à rebours, « Modifier mes informations ».
3. Bon code : le compte est créé, le client est connecté et arrive sur « Mon compte ».

Recharger la page garde l'écran du code (`sessionStorage` : identifiant de l'inscription et email, jamais le mot de passe ni le code).

## API

| Route | Entrée | Réponse |
|---|---|---|
| `POST /auth/register` | les champs actuels | 202 `{ registrationId, resendIn }`, sans cookie |
| `POST /auth/register/resend` | `registrationId` | 200 `{ resendIn }` |
| `POST /auth/register/verify` | `registrationId`, `code` | 201, le compte et le cookie |

## Données

- `pending_registrations` : `id` (UUID au hasard), prénom, nom, email, téléphone, hash bcrypt du mot de passe, empreinte du code, expiration,
  essais, date de création. Plusieurs lignes possibles pour un même email.
- `email_sends` : email et date de chaque envoi. Les limites se comptent dessus.

Les lignes de plus de 24 heures sont effacées au passage d'une nouvelle inscription.

## Sécurité

- **Le code est lié au navigateur qui s'est inscrit** (`registrationId`). Sans cela, un inconnu pourrait relancer une inscription avec
  l'email d'une victime et son propre mot de passe : la victime, en tapant le dernier code reçu, créerait le compte avec le mot de passe de
  l'inconnu.
- Code : 6 chiffres (`crypto.randomInt`), 10 minutes, 5 essais, usage unique. Un nouveau code annule l'ancien.
- Stockage : HMAC-SHA256 avec une clé dérivée de `JWT_SECRET`, comparaison à temps constant. L'essai est compté en base avant la
  comparaison, en une seule requête, pour que des essais simultanés ne passent pas la limite.
- Limites par email : 60 secondes entre deux envois, 5 envois par heure. Plafond du site : 400 envois par 24 heures. Le contrôle et
  l'enregistrement se font sous un verrou PostgreSQL sur l'email.
- Limites par adresse IP : inscription 10 par heure, renvoi 10 par heure, vérification 20 par quart d'heure.
- **Email déjà pris** : même réponse, même ligne en attente (sans code utilisable), mêmes limites. Seul le propriétaire reçoit un email
  « vous avez déjà un compte », avec le lien de connexion. Les deux chemins hachent un mot de passe et envoient un email, donc durent à peu près pareil.
- Un seul message pour un code faux, expiré, épuisé ou une inscription inconnue : « Code incorrect ou expiré ».
- Envoi en échec : 503 « Impossible d'envoyer l'email, réessayez ».
- Limite connue : quelqu'un peut épuiser les 5 envois par heure d'un email qui n'est pas le sien, et bloquer son inscription une heure.

## Comptes existants et personnel

- Les comptes existants restent valables, sans code.
- Les comptes créés par l'admin (page Comptes, `create-admin`) ne changent pas : l'admin se porte garant de la personne.
- `PATCH /auth/email` est réservé au personnel : sinon un client pourrait remplacer son email vérifié par n'importe lequel. Le front ne
  propose ce changement que dans le back-office.

## Configuration

Variables de l'API : `MAIL_TRANSPORT` (`gmail` ou `console`), `MAIL_FROM`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`.

La solution ne dépend pas de l'hébergeur : sur le futur VPS, les mêmes variables vont dans `/opt/dropzone/.env`. Le code les ajoute à
`docker-compose.prod.yml` et à `deploy/env.production.example`.

- `console` : le code s'affiche dans le terminal. Pour le PC seulement, à demander explicitement (on ne se fie pas à `NODE_ENV`).
- Rien de réglé : l'inscription répond 503, le reste de la boutique marche.

Réglage fait une fois par Mehdi, avec un guide pas à pas dans `deploy/` : un compte Gmail réservé à la boutique, un projet Google Cloud avec
l'API Gmail, un écran de consentement passé « En production » (en « Test », le jeton meurt au bout de 7 jours), la permission `gmail.send`
seule, puis le jeton dans les variables de Render. Google affiche un avertissement « application non vérifiée » à ce moment-là, vu par le
propriétaire seulement. Changer le mot de passe de ce compte Gmail annule le jeton : il faut en refaire un.

## Œil sur les mots de passe

Un composant `components/ui/PasswordInput.tsx` : le champ et un bouton œil (`type="button"`, libellé « Afficher » ou « Masquer le mot de
passe », zone de 44 px), caché par défaut. Utilisé dans la connexion, l'inscription, les 4 champs de « Mon compte » du back-office et la
fenêtre du code des prix d'achat (recaché à chaque ouverture). Le mot de passe provisoire et la réinitialisation sont déjà en clair.

## Tests

- API (base locale `.env.test`) : aucun compte avant le code ; bon code ; code faux, expiré, rejoué, 6e essai ; essais simultanés ;
  renvoi trop tôt, 6e envoi, plafond du site ; ancien code refusé après renvoi ; deux inscriptions sur le même email ; email déjà pris
  (réponses identiques, autre email envoyé) ; envoi en échec ; transport non réglé ; changement d'email refusé à un client ; comptes
  existants et du personnel inchangés. Les tests d'inscription actuels sont adaptés. Le transport est remplacé par un faux en mémoire.
- Front : la logique pure (nettoyage du code collé, compte à rebours, reprise après rechargement).
- Types, lint, build, puis vérification à l'écran sur téléphone et ordinateur avec une API locale.

## Mise en ligne

1. Mehdi fait le réglage Google et ajoute les variables sur Render **avant** la fusion.
2. Sauvegarde Neon, fusion, migration appliquée par Render.
3. Vérifier sur Render que `TRUST_PROXY` donne bien l'adresse du visiteur (sinon tous les clients partagent les limites par IP).
4. De vraies inscriptions d'essai en ligne, au moins avec une adresse Gmail et une adresse Outlook, en regardant si le code arrive en boîte
   de réception ou dans les indésirables.
