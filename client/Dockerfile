# L'image du front. `output: "standalone"` (next.config.ts) produit un dossier
# qui contient le serveur Next et seulement les fichiers de node_modules utiles.

# ---------- 1. Compiler ----------
FROM mirror.gcr.io/library/node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Le relais /api de next.config.ts est figé au build : l'adresse de l'API (le nom
# du service dans docker-compose) doit donc être connue ici.
ARG API_URL=http://api:5000
ENV API_URL=$API_URL
# L'adresse publique et l'indexation par Google : lues à la construction par robots.txt et les pages fixes.
ARG SITE_URL
ARG SITE_INDEXABLE=false
ENV SITE_URL=$SITE_URL SITE_INDEXABLE=$SITE_INDEXABLE
RUN npm run build

# ---------- 2. Lancer ----------
FROM mirror.gcr.io/library/node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
# Les mêmes au lancement : les pages rafraîchies après coup les relisent.
ARG SITE_URL
ARG SITE_INDEXABLE=false
ENV SITE_URL=$SITE_URL SITE_INDEXABLE=$SITE_INDEXABLE
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
