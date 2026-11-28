# Lanas de Sali

Tienda en línea de prendas de lana tejidas a mano: catálogo con stock por talla, carrito, cuentas de cliente, pedidos con pago por transferencia o contra entrega, y un panel de administración para gestionar productos, inventario, pagos y despachos.

![CI](https://github.com/dannygetcode/Sitio-Web/actions/workflows/ci.yml/badge.svg)

| | |
|---|---|
| **Web** | Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4 |
| **API** | NestJS 11, Drizzle ORM, PostgreSQL 17 (PGlite en desarrollo y pruebas), OpenAPI |
| **Pruebas** | Jest + Supertest (52 casos, unitarias e integración), Playwright (E2E en escritorio y móvil) |
| **Operación** | Docker Compose, GitHub Actions |

![Inicio de la tienda](docs/capturas/01-inicio.png)

## De dónde viene

La primera versión (etiqueta [`v0-original`](https://github.com/dannygetcode/Sitio-Web/tree/v0-original)) era un sitio estático: diez páginas HTML, una por producto, con precios escritos a mano y un carrito que se perdía al recargar. No se podía comprar, no había cuentas ni forma de administrar el inventario, y el repositorio pesaba 200 MB por imágenes de 7 MB y `node_modules` versionados.

Esta versión se rehízo como producto: primero los [requerimientos](docs/requisitos.md), luego el [diseño](docs/diseno.md) con sus [decisiones](docs/adr), después el código, las pruebas y la [guía de despliegue](docs/despliegue.md). Las fotos originales se conservaron y se convirtieron a WebP (de 198 MB a 2,5 MB).

## Qué hace

**Cliente**
- Navega el catálogo por categoría o búsqueda; ve fotos, descripción, cuidados y stock por talla.
- Arma el carrito sin cuenta. El carrito se cotiza siempre contra la API: precio, stock y envío reales (gratis desde $150.000).
- Se registra o ingresa y compra con Nequi, Daviplata, transferencia Bancolombia o contra entrega.
- Ve sus pedidos, las instrucciones de pago, el historial de estados y la guía del envío. Puede cancelar mientras el pedido no esté pagado.

**Administración** (`/admin`)
- Resumen: ventas de 30 días, pagos por confirmar, pedidos por despachar y productos con poco stock.
- Pedidos: filtros por estado y búsqueda; confirmar pago con referencia, pasar a preparación, despachar con número de guía, entregar o cancelar con motivo.
- Productos: crear y editar con tallas, stock y fotos; publicar u ocultar.
- Clientes con número de pedidos y total comprado, y un registro de auditoría de cada acción.

| | |
|---|---|
| ![Producto](docs/capturas/03-producto.png) | ![Carrito](docs/capturas/04-carrito.png) |
| ![Checkout](docs/capturas/05-checkout.png) | ![Pedido del cliente](docs/capturas/06-pedido-cliente.png) |
| ![Panel: resumen](docs/capturas/07-admin-resumen.png) | ![Panel: pedido](docs/capturas/09-admin-pedido.png) |

## Arquitectura

Dos aplicaciones en un monorepo. El navegador solo habla con Next.js, que reenvía `/api/*` a la API: la cookie de sesión es del mismo origen, no hace falta abrir CORS y la API puede vivir en una red privada. La web no decide nada de negocio; precios, stock y permisos los valida siempre la API.

La API está organizada por módulos de dominio. Las reglas que no dependen de la base de datos (estados del pedido, totales, envío, límites del carrito) viven en `dominio/` y se prueban aisladas. Un guard global exige sesión y rol donde corresponde, y un filtro global da a todos los errores la misma forma: `{ estado, codigo, mensaje, detalles? }`.

![Diagrama de componentes](docs/diagramas/01-componentes.svg)

### Datos

Diez tablas en PostgreSQL. Los pedidos copian nombre, talla y precio de cada artículo, así que editar un producto no altera compras pasadas; las variantes nunca se borran, se desactivan. Los montos son enteros en pesos. El stock tiene un `CHECK (stock >= 0)` como última defensa.

![Modelo de datos](docs/diagramas/02-modelo-datos.svg)

### Compra sin sobreventa ni pedidos duplicados

El punto delicado de una tienda es que dos personas compren la última unidad a la vez, o que un doble clic cree dos pedidos. El checkout lo resuelve así ([ADR 0003](docs/adr/0003-pedidos-transaccionales.md)):

1. Cada intento de compra lleva una cabecera `Idempotency-Key`. Si llega repetida, la API devuelve el pedido ya creado; un índice único `(usuario_id, idempotencia)` cubre el caso de dos peticiones simultáneas.
2. Dentro de una transacción, cada línea hace `UPDATE variantes SET stock = stock - n WHERE id = ? AND stock >= n`. Si alguna fila no se actualiza, se revierte todo y la respuesta es `409 STOCK_INSUFICIENTE`.
3. Los precios salen del catálogo en ese momento; lo que envíe el navegador se ignora.

Hay una prueba que lanza diez compras simultáneas de la última unidad y exige exactamente un pedido creado, nueve rechazos y stock final cero. En CI corre contra PostgreSQL real.

![Secuencia de compra](docs/diagramas/03-secuencia-compra.svg)

### Estados del pedido

Un solo método cambia el estado: valida la transición, bloquea la fila, devuelve el stock si se cancela antes del despacho y deja el evento en el historial. Los pedidos por transferencia vencen a las 48 horas y se cancelan solos, liberando las unidades.

![Máquina de estados del pedido](docs/diagramas/04-estados-pedido.svg)

### Seguridad

- Contraseñas con bcrypt (costo 12). El login tarda lo mismo exista o no el correo y responde el mismo mensaje.
- Sesión JWT en cookie `httpOnly`, `SameSite=Lax` y `Secure` en producción. Cerrar sesión sube una versión de token en la base de datos, así que el token deja de servir aunque alguien lo haya copiado ([ADR 0005](docs/adr/0005-sesion-en-cookie.md)).
- Límite de 5 intentos por minuto en registro e ingreso; `helmet`; validación estricta que rechaza campos no declarados (nadie puede enviarse `rol: "ADMIN"` ni un precio propio).
- Rutas `/admin` protegidas en la API por rol; la web solo hace una comprobación optimista para no mostrar pantallas vacías.
- Redirecciones tras ingresar limitadas a rutas internas.

### Pagos

Los métodos actuales (transferencias que confirma la administración y contra entrega) están detrás de una interfaz `ProveedorPago`. Conectar una pasarela como Wompi o Mercado Pago es implementar esa interfaz y su webhook, ya reservado en `POST /api/pagos/webhook/:proveedor`; el flujo del pedido no cambia ([ADR 0004](docs/adr/0004-pagos-por-proveedor.md)). Quedó pendiente porque cobra comisión por transacción.

## Cómo correrlo

Requiere Node 20.9 o superior.

```bash
npm install
npm run dev
```

- Tienda: http://localhost:3000
- Panel: http://localhost:3000/admin con `admin@lanasdesali.local` / `admin-local-123` (cuenta que solo se crea en desarrollo)
- API y documentación interactiva: http://localhost:4000/api/docs

No hace falta instalar PostgreSQL: sin `DATABASE_URL` la API usa PGlite, PostgreSQL compilado a WebAssembly, y guarda los datos en `apps/api/.datos/` ([ADR 0002](docs/adr/0002-drizzle-postgres-pglite.md)). Al arrancar aplica las migraciones y carga el catálogo inicial.

Con Docker y PostgreSQL real:

```bash
cp .env.example .env    # completar las claves
docker compose up --build
```

## Pruebas

```bash
npm test          # API: 52 pruebas unitarias y de integración sobre PGlite en memoria
npm run e2e       # Playwright: compra completa, despacho desde el panel, permisos y móvil
npm run lint
```

Las pruebas de integración levantan la aplicación completa por archivo con su propia base de datos. Cubren registro y sesión (incluido que un token revocado deje de servir), límite de intentos, cotización, checkout, idempotencia, concurrencia sobre la última unidad, rollback cuando un producto se agota, cancelación con devolución de stock, vencimiento de pedidos, aislamiento entre clientes, permisos de administración, CRUD de productos con auditoría y el ciclo completo de un pedido. Con `TEST_DATABASE_URL` corren contra PostgreSQL.

La prueba E2E recorre lo que haría una persona: encuentra un chaleco, elige talla, se registra en mitad del checkout, paga por Nequi; luego la administración confirma el pago, prepara y despacha con guía, y el cliente ve la guía en su pedido.

GitHub Actions ejecuta todo en cada push: tipos y pruebas de la API sobre PostgreSQL y PGlite, lint y build de la web, Playwright y la construcción de las imágenes Docker.

## Despliegue

Por ahora el proyecto corre en local. La [guía de despliegue](docs/despliegue.md) compara tres caminos con sus costos: un servidor pequeño con Docker Compose y Caddy (unos 6 USD al mes, recomendado si la tienda empieza a vender), plataformas con capa gratuita para mostrarlo como portafolio (Vercel, Render y Neon), y contenedores que escalan a cero.

![Diagrama de despliegue](docs/diagramas/05-despliegue.svg)

## Estructura

```
apps/
  api/                      NestJS
    src/
      auth/  catalogo/  pedidos/  pagos/  admin/  salud/
      comun/                guard de sesión y roles, filtro de errores
      dominio/              estados, totales, límites (sin dependencias)
      db/                   esquema Drizzle, migraciones, semilla
    test/                   integración con Supertest
  web/                      Next.js
    src/app/(tienda)/       inicio, catálogo, producto, carrito, checkout, cuenta
    src/app/admin/          panel de administración
    src/proxy.ts            redirección a /ingresar sin sesión
    e2e/                    Playwright
docs/
  requisitos.md  diseno.md  despliegue.md  adr/  diagramas/  capturas/
```

## Pendiente

- Pasarela de pago con tarjeta y PSE (interfaz lista; pendiente por costo).
- Correos de confirmación y de cambio de estado; con ellos, recuperación de contraseña.
- Subida de fotos desde el panel a un almacenamiento de objetos (hoy se indican rutas o URL).
- Publicarlo en línea siguiendo la guía de despliegue.
