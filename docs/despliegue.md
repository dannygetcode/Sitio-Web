# Despliegue

Hoy el proyecto corre en local. Esta guía explica cómo levantarlo completo y qué opciones hay cuando se quiera publicar, con lo que cuesta cada una. Los precios cambian: tómalos como orden de magnitud y confírmalos en la página de cada proveedor antes de decidir.

## 1. Local

**Sin Docker** (lo más rápido para desarrollar):

```bash
npm install
npm run dev          # API en :4000 (PGlite en apps/api/.datos) y web en :3000
```

La API crea el catálogo inicial y una cuenta de administración local (`admin@lanasdesali.local` / `admin-local-123`). PGlite es PostgreSQL compilado a WebAssembly: mismo SQL, mismas transacciones, sin instalar nada ([ADR 0002](adr/0002-drizzle-postgres-pglite.md)).

**Con Docker** (igual a producción, con PostgreSQL real):

```bash
cp .env.example .env   # completar POSTGRES_PASSWORD, JWT_SECRETO, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up --build
```

Solo la web publica un puerto (3000). La API y la base de datos quedan en la red interna de Docker.

## 2. Qué hay que tener en cuenta al publicar

| Pieza | Requisito |
|---|---|
| Web (Next.js) | Node 20.9+ o la imagen `apps/web/Dockerfile`. `API_INTERNA` se fija al compilar porque Next guarda los rewrites en el build. |
| API (NestJS) | Node 20.9+ o la imagen `apps/api/Dockerfile`. Aplica migraciones al arrancar. `JWT_SECRETO` de 32+ caracteres; sin él no arranca en producción. |
| Base de datos | PostgreSQL 15+ con `DATABASE_URL`. Copia de seguridad diaria. |
| HTTPS | Obligatorio: la cookie de sesión lleva `Secure` en producción. |
| Pedidos vencidos | La API los cancela cada 10 minutos y también antes de cada compra y al abrir el panel, así que funciona aunque la plataforma apague el contenedor cuando no hay tráfico. |

## 3. Opciones

### A. Un servidor pequeño con Docker Compose (recomendada para vender)

Una VPS de 1 vCPU y 1 a 2 GB de RAM (Hetzner, DigitalOcean, Contabo, Lightsail) corre las tres piezas con el mismo `docker-compose.yml`. Delante va [Caddy](https://caddyserver.com), que obtiene y renueva el certificado HTTPS solo:

```
# Caddyfile
lanasdesali.co {
  reverse_proxy web:3000
}
```

- **Costo:** del orden de 5 a 7 USD al mes por el servidor, más el dominio (unos 10 a 15 USD al año para un `.co`).
- **A favor:** precio fijo y bajo, sin límites de uso, todo en un lugar, mismo entorno que en local.
- **En contra:** tú administras el sistema operativo, las actualizaciones y las copias de seguridad (`pg_dump` diario con `cron` hacia un bucket o tu correo).

Es lo que hacías con máquinas virtuales, pero con una mucho más pequeña: esta tienda no necesita más.

### B. Plataformas administradas con capa gratuita (recomendada para portafolio)

| Pieza | Servicio | Nota |
|---|---|---|
| Web | Vercel | Next.js sin configuración. La capa Hobby es para uso personal y no comercial; para vender hay que pasar a Pro. |
| API | Render, Railway o Fly.io | Despliegan desde el Dockerfile. Las capas gratuitas apagan el servicio sin tráfico: la primera petición tarda unos segundos. |
| Base de datos | Neon o Supabase | PostgreSQL administrado con capa gratuita y copias automáticas. Solo hay que poner `DATABASE_URL`. |

- **Costo:** 0 USD mientras quepa en las capas gratuitas.
- **A favor:** sin servidores que mantener, HTTPS y despliegue automático desde GitHub.
- **En contra:** tres proveedores que configurar, arranques en frío y límites que cambian con el tiempo.

### C. Contenedores que escalan a cero (Google Cloud Run, AWS App Runner)

Las mismas dos imágenes en un servicio que cobra por segundo de uso, con Neon como base de datos. Con poco tráfico cuesta casi nada y aguanta picos sin intervención. Conviene cuando haya ventas regulares y no quieras administrar un servidor.

## 4. Recomendación

1. **Ahora (portafolio):** dejarlo en local con `docker compose`, o publicarlo con la opción B si quieres un enlace para mostrar.
2. **Si la tienda empieza a vender:** opción A. Por unos 6 USD al mes tienes todo bajo control, y el paso a C es directo porque las imágenes son las mismas.
3. **Antes de cobrar en línea:** conectar una pasarela (Wompi o Mercado Pago) implementando `ProveedorPago` y su webhook ([ADR 0004](adr/0004-pagos-por-proveedor.md)). Tiene comisión por transacción, por eso quedó pendiente.

## 5. Lista de verificación antes de publicar

- [ ] `.env` con secretos propios; nada de los valores de ejemplo.
- [ ] HTTPS activo y dominio apuntando al servidor.
- [ ] Copia de seguridad diaria de PostgreSQL probada (restaurar al menos una vez).
- [ ] `ADMIN_PASSWORD` larga y única: todavía no hay cambio de contraseña desde el panel.
- [ ] `CUENTA_PAGOS` con los datos reales de Nequi, Daviplata o Bancolombia.
- [ ] CI en verde en `main`.
