# ADR 0002. Drizzle ORM con PostgreSQL en producción y PGlite en desarrollo

- **Estado:** aceptada · **Fecha:** 2026-11-28

## Contexto
Un comercio necesita transacciones, restricciones (`CHECK stock >= 0`, únicos) y actualizaciones condicionales: PostgreSQL. Pero exigir Docker o una instalación de PostgreSQL para correr las pruebas complica el desarrollo y la CI.

## Decisión
- **Drizzle ORM**: esquema en TypeScript, SQL explícito (se ve exactamente qué consulta corre) y migraciones generadas.
- **Dos controladores con el mismo esquema**: `node-postgres` cuando hay `DATABASE_URL`, y **PGlite** (PostgreSQL compilado a WebAssembly, en el mismo proceso) cuando no. Las pruebas de integración usan PGlite en memoria: PostgreSQL real, sin servidor.

## Consecuencias
- `npm run dev` funciona sin instalar nada más; las pruebas corren en cualquier máquina.
- PGlite es de un solo proceso: no sirve para producción, solo para desarrollo y pruebas.
