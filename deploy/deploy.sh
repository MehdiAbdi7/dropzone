#!/usr/bin/env bash
# Déploie une version de la boutique sur le VPS (lancé par GitHub Actions après chaque fusion dans main, ou à la main) :
#   ./deploy/deploy.sh <tag>        <tag> : l'étiquette des images (les 12 premiers caractères du commit), ou « latest »
# Les étapes, dans cet ordre :
#   1. une sauvegarde de la base (si elle tourne déjà) : le filet de sécurité avant toute migration ;
#   2. le téléchargement des images de cette version ;
#   3. le démarrage : les migrations passent d'abord, puis l'API, puis le site ;
#   4. l'attente que l'API et le site répondent (tests de santé) ;
#   5. en cas d'échec : retour automatique à la version précédente, et le script se termine en erreur.
# Le retour arrière remet le CODE de la version précédente. Il ne défait PAS une migration de base déjà appliquée : dans ce cas rare,
# on restaure la sauvegarde de l'étape 1 (voir deploy/README.md).
set -euo pipefail

cd "$(dirname "$0")/.."

TAG="${1:?Usage : ./deploy/deploy.sh <tag>}"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file .env)
STATE_FILE=".deployed-tag"
WAIT_SECONDS=240

if [ ! -f .env ]; then
  echo "Le fichier .env manque dans $(pwd) : copie deploy/env.production.example en .env et remplis-le." >&2
  exit 1
fi

previous=""
if [ -f "$STATE_FILE" ]; then
  previous="$(cat "$STATE_FILE")"
fi

# Le nom d'un conteneur sain ou non : « healthy », « unhealthy », « starting » (ou vide s'il n'existe pas).
health_of() {
  local id
  id="$("${COMPOSE[@]}" ps -q "$1" 2>/dev/null || true)"
  if [ -z "$id" ]; then
    echo "absent"
    return
  fi
  docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id" 2>/dev/null || echo "absent"
}

wait_healthy() {
  local elapsed=0
  while [ "$elapsed" -lt "$WAIT_SECONDS" ]; do
    if [ "$(health_of api)" = "healthy" ] && [ "$(health_of web)" = "healthy" ]; then
      return 0
    fi
    sleep 5
    elapsed=$((elapsed + 5))
  done
  return 1
}

echo "==> Déploiement de la version $TAG (précédente : ${previous:-aucune})"

# 1. La sauvegarde avant migration. Au tout premier déploiement, la base n'existe pas encore : rien à sauvegarder.
if [ -n "$("${COMPOSE[@]}" ps -q backup 2>/dev/null || true)" ]; then
  echo "==> Sauvegarde de la base avant le déploiement"
  "${COMPOSE[@]}" exec -T backup /bin/sh /backup.sh once || {
    echo "La sauvegarde a échoué : déploiement annulé (rien n'a été modifié)." >&2
    exit 1
  }
fi

# 2 et 3. Les images, puis le démarrage.
export TAG
"${COMPOSE[@]}" pull
"${COMPOSE[@]}" up -d --remove-orphans

# 4. L'attente des tests de santé.
echo "==> Attente de l'API et du site (jusqu'à ${WAIT_SECONDS} s)"
if wait_healthy; then
  echo "$TAG" >"$STATE_FILE"
  # Le ménage : les images qui ne servent plus (celles de la version précédente restent, pour un retour rapide).
  docker image prune -f >/dev/null
  echo "==> Version $TAG en ligne."
  exit 0
fi

# 5. L'échec : on remet la version précédente.
echo "!! La version $TAG ne répond pas." >&2
"${COMPOSE[@]}" logs --tail 60 api web migrate >&2 || true
failed="$TAG"
if [ -n "$previous" ] && [ "$previous" != "$TAG" ]; then
  echo "==> Retour à la version précédente ($previous)" >&2
  export TAG="$previous"
  "${COMPOSE[@]}" up -d --remove-orphans
  if wait_healthy; then
    echo "==> La version $previous est revenue. Le déploiement de $failed a échoué." >&2
  else
    echo "!! La version précédente ne répond pas non plus : regarde les journaux (docker compose logs)." >&2
  fi
else
  echo "Pas de version précédente à remettre." >&2
fi
exit 1
