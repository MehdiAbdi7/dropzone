#!/usr/bin/env bash
# Prouve la sauvegarde distante de bout en bout, avec un faux coffre : envoi, essai de restauration, puis destruction de la
# base et restauration avec la commande de deploy/README.md. Lancé par la CI ; sur un PC avec Docker : ./deploy/test-sauvegarde.sh
# Tout vit dans le projet « dropzone-essai » : les volumes de la vraie boutique ne sont jamais touchés.
set -euo pipefail
cd "$(dirname "$0")/.."

export DOMAIN=exemple.dz ACME_EMAIL=test@exemple.dz POSTGRES_PASSWORD=factice JWT_SECRET=factice-factice-factice-factice-factice
export BACKUP_S3_ENDPOINT=coffre:8443 BACKUP_S3_REGION=us-east-1 BACKUP_S3_BUCKET=dropzone
export BACKUP_S3_KEY=cle-factice BACKUP_S3_SECRET=secret-factice BACKUP_CIPHER_PASS=phrase-factice
CERTS_DIR="$(mktemp -d)"
export CERTS_DIR
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=coffre -keyout "$CERTS_DIR/private.key" -out "$CERTS_DIR/public.crt" 2>/dev/null
chmod 755 "$CERTS_DIR"
chmod 644 "$CERTS_DIR"/*

COMPOSE=(docker compose -p dropzone-essai --env-file /dev/null -f docker-compose.prod.yml -f deploy/test-sauvegarde.compose.yml)
cleanup() {
  status=$?
  [ "$status" -eq 0 ] || "${COMPOSE[@]}" logs --tail 80 db sauvegarde-distante coffre
  "${COMPOSE[@]}" down -v >/dev/null 2>&1 || true
  rm -rf "$CERTS_DIR"
}
trap cleanup EXIT

sql() { "${COMPOSE[@]}" exec -T db psql -U dropzone -d dropzone -Atc "$1"; }
wait_for() { # <ce qu'on attend> <commande>
  local what="$1"
  shift
  for _ in $(seq 90); do
    if "$@" >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "Trop long : $what" >&2
  return 1
}
has_backup() { "${COMPOSE[@]}" exec -T sauvegarde-distante pgbackrest info --output=json | grep -q '"label"'; }
archived() { [ "$(sql "SELECT last_archived_wal >= '$1' FROM pg_stat_archiver")" = "t" ]; }

"${COMPOSE[@]}" build db
"${COMPOSE[@]}" up -d coffre
# Le bucket du faux coffre (chez Backblaze, il est créé à la main).
bucket_ready() {
  echo "s3.bucket.create -name dropzone" | "${COMPOSE[@]}" exec -T coffre weed shell
  echo "s3.bucket.list" | "${COMPOSE[@]}" exec -T coffre weed shell | grep -q dropzone
}
wait_for "le faux coffre" bucket_ready
"${COMPOSE[@]}" up -d db sauvegarde-distante
wait_for "la première sauvegarde" has_backup

# Une ligne écrite APRÈS la sauvegarde complète : seul le journal envoyé chaque minute peut la ramener.
sql "CREATE TABLE essai (vente text); INSERT INTO essai VALUES ('vente-apres-sauvegarde')"
segment="$(sql "SELECT pg_walfile_name(pg_switch_wal())")"
wait_for "l'envoi du journal" archived "$segment"

echo "==> Essai de restauration à part"
"${COMPOSE[@]}" exec -T sauvegarde-distante bash /sauvegarde-distante.sh essai "SELECT vente FROM essai" | tee /dev/stderr | grep -q vente-apres-sauvegarde

echo "==> Catastrophe : la base du serveur est détruite, on la remonte depuis le coffre"
"${COMPOSE[@]}" rm -sf sauvegarde-distante db
docker volume rm dropzone-essai_db-data
# La variable doit être lue DANS le conteneur : les guillemets simples sont voulus.
# shellcheck disable=SC2016
"${COMPOSE[@]}" run --rm --no-deps --entrypoint bash sauvegarde-distante -c \
  'mkdir -p "$PGBACKREST_PG1_PATH" && chmod 700 "$PGBACKREST_PG1_PATH" && pgbackrest --delta restore'
"${COMPOSE[@]}" up -d db
wait_for "la base restaurée" sql "SELECT 1 WHERE NOT pg_is_in_recovery()"
[ "$(sql "SELECT vente FROM essai")" = "vente-apres-sauvegarde" ]
echo "==> Sauvegarde distante : OK"
