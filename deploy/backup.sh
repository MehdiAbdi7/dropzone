#!/bin/sh
# La sauvegarde de la base (service `backup` de docker-compose.prod.yml, image postgres:18-alpine : sh, pas bash).
#   sans argument : tourne en continu, une sauvegarde chaque nuit vers 01 h 30 UTC (02 h 30 à Alger), et une au démarrage si la
#                   dernière a plus de 24 h
#   « once »       : une sauvegarde tout de suite, puis s'arrête (utilisé par deploy.sh avant chaque déploiement)
# Chaque fichier est un `pg_dump` complet, compressé : dropzone-AAAAMMJJ-HHMMSS.sql.gz dans /backups. Les fichiers de plus de
# RETENTION_DAYS jours sont supprimés. Un fichier n'apparaît qu'une fois complet (écrit en .partial puis renommé), et un fichier vide
# est refusé : une sauvegarde cassée ne remplace jamais une bonne.
# La connexion vient des variables PGHOST, PGUSER, PGPASSWORD et PGDATABASE.
set -eu

BACKUP_DIR=/backups
KEEP_DAYS="${RETENTION_DAYS:-14}"

dump() {
  stamp="$(date -u +%Y%m%d-%H%M%S)"
  final="$BACKUP_DIR/dropzone-$stamp.sql.gz"
  raw="$BACKUP_DIR/.dropzone-$stamp.sql"
  # `--clean --if-exists` : le fichier se restaure par-dessus une base existante sans erreur.
  if ! pg_dump --no-owner --clean --if-exists --file "$raw"; then
    rm -f "$raw"
    echo "[sauvegarde] ÉCHEC de pg_dump"
    return 1
  fi
  gzip -9 -c "$raw" >"$final.partial"
  rm -f "$raw"
  if [ ! -s "$final.partial" ]; then
    rm -f "$final.partial"
    echo "[sauvegarde] ÉCHEC : fichier vide"
    return 1
  fi
  mv "$final.partial" "$final"
  echo "[sauvegarde] OK : $final ($(du -h "$final" | cut -f1))"
  # Le ménage vient APRÈS une sauvegarde réussie : sans cela, des échecs répétés videraient le dossier.
  find "$BACKUP_DIR" -name 'dropzone-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
}

mkdir -p "$BACKUP_DIR"

if [ "${1:-}" = "once" ]; then
  dump
  exit $?
fi

# Au démarrage : une sauvegarde si la dernière date de plus de 24 h (ou s'il n'y en a pas).
if [ -z "$(find "$BACKUP_DIR" -name 'dropzone-*.sql.gz' -mmin -1440 2>/dev/null | head -n 1)" ]; then
  dump || true
fi

# Ensuite, on regarde l'heure toutes les 10 minutes : la sauvegarde de la nuit part dans l'heure 01 UTC, une seule fois par jour.
last_day=""
while true; do
  sleep 600
  if [ "$(date -u +%H)" = "01" ] && [ "$(date -u +%Y%m%d)" != "$last_day" ]; then
    dump || true
    last_day="$(date -u +%Y%m%d)"
  fi
done
