# ADR 0006. Despliegue

- **Estado:** aceptada · **Fecha:** 2026-11-28

## Contexto
Por ahora el proyecto corre en local. Antes se desplegaba en máquinas virtuales, que tienen costo fijo aunque no haya visitas.

## Decisión
- **Local:** `docker compose up` levanta PostgreSQL, la API y la web. Sin Docker, `npm run dev` usa PGlite.
- **Nube (recomendado cuando se publique):** contenedores administrados en lugar de una VM, para pagar solo por uso y no administrar el sistema operativo. Ver [`docs/despliegue.md`](../despliegue.md) con opciones y costos.

## Consecuencias
- Las imágenes Docker son las mismas en local y en la nube.
- La base de datos administrada (Neon, Supabase) se configura solo con `DATABASE_URL`.
