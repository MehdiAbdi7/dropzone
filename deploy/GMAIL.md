# Envoyer les codes d'inscription avec Gmail (gratuit)

À faire **une fois**, avant de mettre en ligne l'inscription par code. Sans ce réglage, l'inscription répond
« Impossible d'envoyer l'email » et le reste de la boutique marche.

L'API passe par l'API Gmail, en HTTPS : cela marche sur Render gratuit (qui bloque les ports SMTP) comme sur un VPS.
Les clients peuvent avoir n'importe quelle adresse (Gmail, Outlook, Yahoo…) : Gmail ne sert qu'à envoyer.

## 1. Le compte qui envoie
Un compte Gmail avec la validation en deux étapes. Pour les essais, un compte personnel convient (son adresse sera
visible par les destinataires). Pour la boutique, un compte réservé à la boutique.

## 2. Le projet Google Cloud
Sur https://console.cloud.google.com, connecté avec ce compte :

1. Créer un projet (nom : `dropzone-emails`). Aucune carte bancaire n'est nécessaire.
2. **APIs et services > Bibliothèque** : chercher **Gmail API**, puis **Activer**.
3. **Google Auth Platform** (écran de consentement) : nom de l'application `DropZone`, ton email, public **Externe**.
4. **Accès aux données** : ajouter la seule permission `https://www.googleapis.com/auth/gmail.send`.
5. **Audience : « Publier l'application » (En production).** En mode « Test », le jeton meurt au bout de 7 jours.
6. **Clients > Créer un client** : type **Application de bureau**. Garder le **Client ID** et le **Client secret**.

Les noms des menus changent parfois : l'important est l'API Gmail activée, la permission `gmail.send`, l'application
en production et un client de type bureau.

## 3. Le jeton
Sur le PC, dans `server/` :

```powershell
npm run gmail:token
```

Le script demande le Client ID et le secret, puis donne une adresse à ouvrir. Google affiche « Google n'a pas validé
cette application » : c'est la tienne, **Paramètres avancés > Accéder à DropZone**, puis autoriser l'envoi. Le terminal
affiche alors la ligne `GMAIL_REFRESH_TOKEN=…`.

Pour essayer l'envoi tout de suite, depuis le PC : `npm run gmail:test` demande les valeurs et envoie un email d'essai.

## 4. Les variables
Sur Render (**Environment**), ou dans `/opt/dropzone/.env` sur le VPS :

| Variable | Valeur |
|---|---|
| `MAIL_TRANSPORT` | `gmail` |
| `MAIL_FROM` | l'adresse Gmail qui envoie |
| `GMAIL_CLIENT_ID` | le Client ID |
| `GMAIL_CLIENT_SECRET` | le secret |
| `GMAIL_REFRESH_TOKEN` | le jeton de l'étape 3 |

Sur Render, enregistrer puis **redéployer** : « Save » seul n'applique pas toujours les variables.

Vérifier aussi `CORS_ORIGINS` : sa **première** adresse doit être celle du site, elle sert au lien de connexion écrit
dans l'email « vous avez déjà un compte » et aux liens de suivi envoyés aux clients (commande, réparation).

Ces trois secrets ne vont jamais dans Git, dans un message ou sur une capture d'écran.

## 5. Vérifier
Créer un compte d'essai avec une adresse Gmail, puis une adresse Outlook. Regarder si le code arrive dans la boîte de
réception ou dans les indésirables.

## Changer de compte (passer au compte de la boutique)
Refaire l'étape 3 en autorisant le nouveau compte, puis changer `GMAIL_REFRESH_TOKEN` et `MAIL_FROM`. Aucun code à
modifier. Pour que l'envoi ne dépende plus d'un compte personnel, refaire aussi l'étape 2 sur le compte de la boutique.

## En cas de panne
Les journaux de l'API disent pourquoi l'email n'est pas parti.

- `jeton Gmail refusé (400) … invalid_grant` : le jeton est annulé (mot de passe du compte changé, accès retiré, ou
  application restée en « Test »). Refaire l'étape 3.
- `envoi Gmail refusé (403)` : l'API Gmail n'est pas activée, ou la permission manque.
- `envoi Gmail refusé (429)` : la limite d'envoi de Gmail est atteinte (environ 500 par jour). Le site s'arrête de
  lui-même à 400.

## En local
`MAIL_TRANSPORT=console` : rien n'est envoyé, le code s'affiche dans le terminal de l'API. À ne jamais mettre en ligne.

## La connexion de l'administrateur
Après le mot de passe, l'administrateur reçoit un code par email, à **l'adresse de son compte**. Cette adresse doit
être une vraie boîte, protégée par la validation en deux étapes.

**En secours**, si les emails ne partent plus : sur Render (**Environment**), ajouter `ADMIN_EMAIL_CODE` = `off` et
redéployer. L'admin se connecte alors avec son mot de passe seul. Remettre `on` dès que l'envoi remarche.
