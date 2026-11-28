# Imagen de la API. Se construye desde la raíz del repositorio:
#   docker build -f apps/api/Dockerfile -t lanas-api .
FROM node:22-alpine AS base
WORKDIR /app

FROM base AS dependencias
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace apps/api

FROM dependencias AS compilacion
COPY apps/api apps/api
RUN npm run build --workspace apps/api \
 && npm prune --omit=dev --workspace apps/api

FROM base AS ejecucion
ENV NODE_ENV=production PUERTO=4000
# node_modules puede estar en la raíz (hoisting) o en el workspace: se copia el árbol completo ya podado.
COPY --from=compilacion --chown=node:node /app ./
USER node
WORKDIR /app/apps/api
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s CMD wget -qO- http://127.0.0.1:4000/api/salud || exit 1
# Aplica migraciones al arrancar (idempotente) y sirve la API.
CMD ["node", "dist/main.js"]
