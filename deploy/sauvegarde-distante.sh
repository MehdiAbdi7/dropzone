#!/usr/bin/env bash
# La sauvegarde HORS DU SERVEUR (service `sauvegarde-distante` de docker-compose.prod.yml), avec pgBackRest.
# La base envoie elle-même son journal (WAL) au coffre, au plus tard chaque minute ; ce script fait le reste :
#   sans argument     : prépare le coffre, puis chaque nuit une sauvegarde (complète le dimanche, différentielle sinon)
#                       et, le dimanche, un essai de restauration
#   « essai » [sql]   : remonte la dernière sauvegarde dans une base jetable, y lance la requête, puis efface tout
# Les réglages (coffre, clés, chiffrement) sont les variables PGBACKREST_* du compose.
set -u

# Prévient un service de surveillance (healthchecks.io par exemple) : lui envoie un mail si le « ok » de la nuit manque,
# ou tout de suite avec « /fail ».
ping_monitor() {
  [ -z "${BACKUP_PING_URL:-}" ] || curl -fsS -m 10 --retry 3 -o /dev/null "$BACKUP_PING_URL${1:-}" || true
}

backup() {
  if pgbackrest backup --type="$1"; then
    echo "[coffre] sauvegarde $1 envoyée"
    ping_monitor
  else
    echo "[coffre] ÉCHEC de la sauvegarde $1"
    ping_monitor /fail
  fi
}

# Une sauvegarde jamais remontée ne vaut rien : on la remonte pour de vrai, à part, sans toucher à la base en service.
restore_test() (
  query="${1:-SELECT count(*) FROM _prisma_migrations}"
  dir="$(mktemp -d /tmp/essai.XXXXXX)"
  mkdir -m 700 "$dir/data"
  trap 'pg_ctl -D "$dir/data" -m immediate stop >/dev/null 2>&1; rm -rf "$dir"' EXIT
  sql() { psql -h "$dir" -p 5433 -U "$PGBACKREST_PG1_USER" -d "$PGBACKREST_PG1_DATABASE" -Atc "$1"; }

  pgbackrest --pg1-path="$dir/data" --log-level-console=warn restore || exit 1
  # `archive_mode=off` : la base d'essai ne doit RIEN écrire dans le coffre.
  pg_ctl -D "$dir/data" -l "$dir/journal" -w -t 600 \
    -o "-c archive_mode=off -c listen_addresses='' -c unix_socket_directories=$dir -c port=5433" start || { cat "$dir/journal"; exit 1; }
  # Le journal est rejoué en arrière-plan : on attend la fin avant d'interroger.
  for _ in $(seq 600); do
    [ "$(sql 'SELECT pg_is_in_recovery()')" = "f" ] && break
    sleep 1
  done
  result="$(sql "$query")" || exit 1
  echo "[coffre] essai de restauration réussi : $result"
)

# `info` en JSON : un « label » n'apparaît que s'il existe au moins une sauvegarde.
has_backup() { pgbackrest info --output=json | grep -q '"label"'; }

if [ "${1:-}" = "essai" ]; then
  restore_test "${2:-}"
  exit $?
fi

until pgbackrest stanza-create && pgbackrest check; do
  echo "[coffre] le coffre ne répond pas (clés, nom du bucket, adresse ?) : nouvel essai dans 1 minute"
  ping_monitor /fail
  sleep 60
done

has_backup || backup full

# Puis on regarde l'heure toutes les 10 minutes : la nuit, dans l'heure 02 UTC (03 h à Alger), une seule fois par jour.
last_day=""
while true; do
  sleep 600
  if [ "$(date -u +%H)" = "02" ] && [ "$(date -u +%Y%m%d)" != "$last_day" ]; then
    last_day="$(date -u +%Y%m%d)"
    if [ "$(date -u +%u)" = "7" ]; then
      backup full
      restore_test || ping_monitor /fail
    else
      backup diff
    fi
  fi
done
