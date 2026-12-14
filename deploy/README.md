# Mettre DropZone en ligne sur un VPS

Tout est déjà préparé dans le dépôt. Le jour de l'achat du VPS, il reste **une dizaine d'actions**, listées ci-dessous dans l'ordre.
Ensuite, chaque pull request fusionnée dans `main` est testée, construite et mise en ligne toute seule.

| Fichier | Rôle |
|---|---|
| `docker-compose.prod.yml` | Les services : HTTPS (Caddy), base, migrations, API, site, sauvegarde. Redémarrage automatique, tests de santé. |
| `deploy/Caddyfile` | Le relais HTTPS, avec le certificat Let's Encrypt automatique. |
| `deploy/bootstrap-vps.sh` | Prépare un VPS neuf : mises à jour, swap, Docker, pare-feu, SSH sécurisé. À lancer une fois. |
| `deploy/deploy.sh` | Déploie une version : sauvegarde, démarrage, tests de santé, retour arrière automatique si ça échoue. |
| `deploy/backup.sh` | La sauvegarde de la base sur le VPS, chaque nuit. |
| `deploy/db/Dockerfile`, `deploy/sauvegarde-distante.sh` | La sauvegarde chiffrée hors du serveur (pgBackRest). |
| `deploy/test-sauvegarde.sh` | La preuve que cette sauvegarde se remonte, lancée par la CI. |
| `deploy/env.production.example` | Le modèle du fichier `.env` des secrets (jamais dans Git). |
| `.github/workflows/deploy.yml` | Construit les images et déploie après chaque fusion. Inactif tant que `DEPLOY_ENABLED` n'est pas `true`. |

## Le jour de l'achat

### 1. Commander le VPS (Hostarts, plan S)
Ubuntu **24.04**, datacenter Alger, facturation mensuelle. Colle ta **clé SSH publique** dans la case prévue (pas de mot de passe root).
Note l'**adresse IP** du serveur.

### 2. Le nom de domaine
Chez ton fournisseur de domaine, crée un enregistrement DNS **A** : le nom de domaine (ex. `dropzone-dz.com`) vers l'adresse IP du VPS.
Garde la boutique actuelle (Vercel) en ligne tant que tout n'est pas vérifié : change le DNS en dernier (étape 9).

### 3. Une clé SSH réservée au déploiement
Sur ton PC (PowerShell). Cette clé ne sert qu'à GitHub Actions, sans phrase secrète :

```powershell
ssh-keygen -t ed25519 -f $env:USERPROFILE\.ssh\dropzone_deploy -C "github-actions-dropzone" -N '""'
```

Elle fait deux fichiers : `dropzone_deploy` (la clé **privée**, pour GitHub) et `dropzone_deploy.pub` (la clé **publique**, pour le VPS).

### 4. Préparer le serveur (une seule fois)
Depuis le dossier du dépôt, en remplaçant `IP` et en collant le contenu de `dropzone_deploy.pub` :

```powershell
scp deploy/bootstrap-vps.sh root@IP:/root/
ssh root@IP "bash /root/bootstrap-vps.sh 'ssh-ed25519 AAAA...collé-ici github-actions-dropzone'"
```

Le script installe Docker, le pare-feu, 4 Go de swap, et crée l'utilisateur `deploy`. **Avant de fermer la session root**, vérifie dans une
nouvelle fenêtre que `ssh deploy@IP` fonctionne.

### 5. Les secrets du serveur
```powershell
scp deploy/env.production.example deploy@IP:/opt/dropzone/.env
ssh deploy@IP "chmod 600 /opt/dropzone/.env && nano /opt/dropzone/.env"
```
Remplis : `DOMAIN`, `ACME_EMAIL`, `POSTGRES_PASSWORD`, `JWT_SECRET` (génère-les avec `openssl rand -hex 48` sur le serveur), les trois valeurs
`CLOUDINARY_*` (les mêmes que sur Vercel). **Garde `JWT_SECRET` dans ton gestionnaire de mots de passe.**

Les valeurs `BACKUP_*` sont celles du coffre : remplis-les **avant le premier déploiement** (voir l'étape 10).

Pour que les clients puissent créer un compte, ajoute aussi les valeurs d'envoi d'email : voir [GMAIL.md](GMAIL.md).

### 6. Les secrets GitHub
Dépôt GitHub > Settings > Secrets and variables > Actions :
- **Secrets :** `VPS_HOST` (l'adresse IP), `VPS_USER` (`deploy`), `VPS_SSH_KEY` (le contenu **complet** du fichier `dropzone_deploy`, avec les lignes BEGIN et END), et `VPS_KNOWN_HOSTS` (l'identité du serveur, voir ci-dessous).
- **Variables** (onglet Variables) : `DEPLOY_ENABLED` = `true`, `SITE_URL` = `https://TON-DOMAINE`, et `SITE_INDEXABLE` = `false` tant que
  la boutique n'est pas lancée.

**`VPS_KNOWN_HOSTS` : l'identité du serveur.** Elle empêche GitHub de se connecter à un faux serveur qui se ferait passer pour le tien. Relève-la **une seule fois, depuis ton PC** :

```powershell
ssh-keyscan -t ed25519 IP
```

La commande affiche une ligne qui commence par l'adresse IP puis `ssh-ed25519 AAAA...`. Colle cette ligne entière dans le secret. Pour être sûr qu'elle vient bien de ton serveur, compare son empreinte avec celle affichée à la fin du script de l'étape 4 (ou avec celle que te montre ton premier `ssh deploy@IP`, avant de répondre « yes ») :

```powershell
ssh-keyscan -t ed25519 IP | ssh-keygen -lf -
```

Les deux empreintes (`SHA256:...`) doivent être identiques. Si tu réinstalles le serveur, son identité change : refais cette étape.

### 7. Premier déploiement
GitHub > Actions > **Déploiement** > Run workflow. Il construit les images (une dizaine de minutes la première fois), les envoie, les déploie,
et vérifie que l'API et le site répondent. Ouvre ensuite `https://TON-DOMAINE` : le certificat HTTPS est obtenu tout seul en quelques secondes.

### 8. Les données
**Option A : repartir de la boutique actuelle (base Neon).** Sur ton PC, avec l'adresse de connexion Neon :

```powershell
pg_dump "ADRESSE_DE_CONNEXION_NEON" --no-owner --clean --if-exists -f neon.sql
scp neon.sql deploy@IP:/opt/dropzone/
ssh deploy@IP "cd /opt/dropzone && docker compose -f docker-compose.prod.yml --env-file .env exec -T db psql -U dropzone -d dropzone < neon.sql && rm neon.sql"
```

**Option B : une base neuve avec le vrai catalogue.** Le compte admin, puis l'import de la liste de produits :

```bash
cd /opt/dropzone
docker compose -f docker-compose.prod.yml --env-file .env run --rm -e ADMIN_EMAIL=toi@exemple.com -e ADMIN_PASSWORD='un-long-mot-de-passe' migrate npm run create-admin
docker compose -f docker-compose.prod.yml --env-file .env run --rm migrate npm run import:dropzone -- --apply
```
(La commande `import:dropzone` sans `--apply` est une simulation : elle montre ce qu'elle ferait, sans rien écrire.)

### 9. Le basculement
Une fois la boutique vérifiée sur le VPS (connexion au back-office, une commande d'essai, les photos) : passe la variable GitHub `SITE_INDEXABLE` à `true`
si c'est le jour du lancement, puis relance le déploiement (le site doit être reconstruit). Le domaine de la vraie boutique pointe ensuite sur le VPS
(enregistrement A). Garde Vercel quelques jours comme filet.

### 10. Le coffre hors du serveur (à faire avant le premier déploiement)
Le VPS garde une sauvegarde par nuit dans `/opt/dropzone/backups`, mais un serveur perdu l'emporte avec lui. Le coffre est un bucket
**Backblaze B2** : il reçoit, chiffrés, le journal de la base (au plus tard chaque minute) et une sauvegarde chaque nuit, gardés 30 jours.

1. Le bucket : **Private**, chiffrement activé.
2. Sur la page du bucket, **Paramètres de cycle de vie** : « Keep prior versions for this number of days » = **30**. Un fichier
   supprimé reste alors récupérable 30 jours, puis libère vraiment la place.
3. **Application Keys** > Add a New Application Key : accès à **ce seul bucket**, lecture et écriture. Recopie `keyID` et
   `applicationKey` dans `BACKUP_S3_KEY` et `BACKUP_S3_SECRET` (dans le `.env` du VPS, jamais ailleurs).
4. `BACKUP_CIPHER_PASS` : `openssl rand -hex 32`, **recopiée dans ton gestionnaire de mots de passe**.
5. Facultatif : un contrôle gratuit sur healthchecks.io (période : 1 jour), son adresse dans `BACKUP_PING_URL`.

Après le premier déploiement, vérifie que la première sauvegarde est partie (`info` doit montrer un « full backup »), et lance un essai :

```bash
cd /opt/dropzone
C="docker compose -f docker-compose.prod.yml --env-file .env"
$C exec sauvegarde-distante pgbackrest info
$C exec sauvegarde-distante bash /sauvegarde-distante.sh essai
```

## Au quotidien
- **Mettre une nouveauté en ligne :** fusionner la pull request dans `main`. La CI passe, puis le déploiement part seul.
- **Surveiller :** un test gratuit toutes les 5 minutes sur `https://TON-DOMAINE/api/health` (UptimeRobot, par exemple), avec une alerte par mail.
- **Les journaux :** `ssh deploy@IP`, puis `cd /opt/dropzone && docker compose -f docker-compose.prod.yml logs --tail 100 api web`.
- **L'état :** `docker compose -f docker-compose.prod.yml ps`.

## Quand ça va mal
- **Un déploiement échoue :** `deploy.sh` remet tout seul la version précédente et le dit dans les journaux du workflow. Rien à faire, sauf corriger le problème.
- **Une migration a mal tourné :** le retour arrière automatique ne défait pas la base. On restaure la sauvegarde prise juste avant le déploiement :

```bash
cd /opt/dropzone
ls -t backups | head                       # la plus récente, juste avant le déploiement
gunzip -c backups/dropzone-AAAAMMJJ-HHMMSS.sql.gz | docker compose -f docker-compose.prod.yml --env-file .env exec -T db psql -U dropzone -d dropzone
```
- **Le VPS redémarre :** tout repart seul (`restart: unless-stopped`).
- **Ne jamais lancer `docker compose down -v` :** le `-v` supprime le volume de la base.

## Remonter la base depuis le coffre
Pour un serveur perdu, ou une suppression par erreur. Sur un **VPS neuf** : fais les étapes 4 à 7 avec le **même** `.env` (la même
`BACKUP_CIPHER_PASS`), mais sans lancer la boutique avant la restauration (copie seulement le compose et le dossier `deploy/`).

```bash
cd /opt/dropzone
C="docker compose -f docker-compose.prod.yml --env-file .env"
$C stop web api sauvegarde-distante db
$C run --rm --no-deps --entrypoint bash sauvegarde-distante -c 'mkdir -p "$PGBACKREST_PG1_PATH" && chmod 700 "$PGBACKREST_PG1_PATH" && pgbackrest --delta restore'
$C up -d
```

**Revenir à une minute précise** (juste avant une mauvaise manipulation ; tout ce qui a été saisi après est perdu) : remplace la fin
`pgbackrest --delta restore` par `pgbackrest --delta --type=time --target="2026-12-20 14:05:00+01" --target-action=promote restore`.

## Ce que cette préparation ne remplace pas
- Une panne de Hostarts coupe la boutique : le coffre distant et l'alerte limitent le dégât, pas la panne elle-même.
- Il n'y a **pas d'aperçu par branche** (Vercel en donnait un) : les essais se font en local.
- Docker et ces fichiers n'ont pas été lancés sur un vrai serveur avant l'achat : prévois de tester le premier déploiement avec Vercel encore en ligne.
