# PostgreSQL 18 avec pgBackRest, l'outil qui envoie la base vers le coffre distant (14/12).
# La variante Debian : pgBackRest et curl viennent des paquets officiels, rien n'est téléchargé à la main.
FROM mirror.gcr.io/library/postgres:18-bookworm
RUN apt-get update \
  && apt-get install -y --no-install-recommends pgbackrest curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
