# ADR 0001. Monorepo con NestJS para la API y Next.js para la web

- **Estado:** aceptada · **Fecha:** 2026-11-28

## Contexto
El sitio original era HTML estático sin servidor. Hace falta una API transaccional (pedidos, stock, pagos) y dos interfaces: la tienda y el panel de administración.

## Decisión
- **NestJS** para la API: módulos por dominio, inyección de dependencias, *guards* para roles, validación declarativa y OpenAPI generado desde el código.
- **Next.js** para la web: el catálogo se renderiza en el servidor (rápido y bueno para buscadores) y el panel de administración vive en la misma app bajo `/admin`.
- **Un solo lenguaje (TypeScript)** y un monorepo con *npm workspaces*, para versionar API y web juntas.

## Consecuencias
- La API puede crecer por módulos sin tocar las demás partes y la web puede reemplazarse sin tocar las reglas de negocio.
- Dos procesos que desplegar; Docker Compose los une en local.
