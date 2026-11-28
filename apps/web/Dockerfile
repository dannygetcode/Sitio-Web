# Imagen de la web (salida standalone de Next). Se construye desde la raíz del repositorio:
#   docker build -f apps/web/Dockerfile --build-arg API_INTERNA=http://api:4000 -t lanas-web .
FROM node:22-alpine AS base
WORKDIR /app

FROM base AS dependencias
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace apps/web

FROM dependencias AS compilacion
# Next fija los rewrites al compilar: la dirección interna de la API va como argumento de build.
ARG API_INTERNA=http://api:4000
ENV API_INTERNA=$API_INTERNA NEXT_TELEMETRY_DISABLED=1
COPY apps/web apps/web
RUN npm run build --workspace apps/web

FROM base AS ejecucion
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=compilacion --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=compilacion --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=compilacion --chown=node:node /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]
