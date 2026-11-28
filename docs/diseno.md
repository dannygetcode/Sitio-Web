# Diseño del sistema

## Arquitectura

Monorepo con dos aplicaciones:

| Parte | Tecnología | Responsabilidad |
|---|---|---|
| `apps/api` | NestJS 11, Drizzle ORM, PostgreSQL (PGlite en desarrollo) | Reglas de negocio, transacciones, autenticación, OpenAPI |
| `apps/web` | Next.js 16 (App Router), React 19, Tailwind CSS 4 | Tienda, cuenta del cliente y panel de administración |

El navegador solo habla con Next.js. Next reenvía `/api/*` a la API (*rewrites*), así la cookie de sesión es del mismo origen, no hace falta abrir CORS y la API puede quedar en una red privada.

La API sigue módulos por dominio (`catalogo`, `auth`, `pedidos`, `pagos`, `admin`). Cada módulo tiene controlador (HTTP), servicio (reglas) y acceso a datos con Drizzle. Las reglas puras (estados del pedido, totales, envío) viven en `dominio/` sin dependencias, para probarlas aisladas.

## Modelo de datos

| Tabla | Campos principales | Notas |
|---|---|---|
| `usuarios` | id, email (único), nombre, telefono, hash, rol (`CLIENTE`/`ADMIN`), version_token, creado | `version_token` invalida sesiones al cerrar sesión |
| `categorias` | id, nombre, slug, orden | Conjuntos, Guantes, Chalecos, Para regalar |
| `productos` | id, categoria_id, nombre, slug, descripcion, cuidados, precio, activo, destacado | Precio en COP entero |
| `variantes` | id, producto_id, sku (único), talla, stock, activo | `CHECK (stock >= 0)`. Se desactivan, nunca se borran |
| `imagenes` | id, producto_id, url, alt, orden | |
| `pedidos` | id, codigo (único), usuario_id, estado, metodo_pago, subtotal, envio, total, direccion (JSON), guia, idempotencia (única por usuario), vence_en, creado, actualizado | Precios congelados |
| `items_pedido` | pedido_id, variante_id, nombre, talla, precio_unitario, cantidad | Copia del nombre y precio |
| `pagos` | id, pedido_id, metodo, estado, monto, referencia, confirmado_por, creado | Uno o más intentos por pedido |
| `eventos_pedido` | pedido_id, de, a, actor_id, nota, creado | Historial de estados |
| `auditoria` | actor_id, accion, entidad, entidad_id, datos (JSON), creado | Acciones del administrador |

## API (resumen)

Prefijo `/api`. Documentación interactiva en `/api/docs`.

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/catalogo/productos` | público | Lista con filtros `categoria`, `q`, paginación |
| GET | `/catalogo/productos/:slug` | público | Detalle con variantes e imágenes |
| GET | `/catalogo/categorias` | público | Categorías |
| POST | `/carrito/cotizar` | público | Recalcula precios, stock y envío de un carrito |
| POST | `/auth/registro` · `/auth/login` · `/auth/logout` | público | Sesión en cookie `httpOnly` |
| GET | `/auth/yo` | cliente | Usuario actual |
| POST | `/pedidos` | cliente | Checkout. Cabecera `Idempotency-Key` |
| GET | `/pedidos` · `/pedidos/:codigo` | cliente | Mis pedidos |
| POST | `/pedidos/:codigo/cancelar` | cliente | Solo si está pendiente de pago |
| GET | `/admin/resumen` | admin | Indicadores del panel |
| GET · POST · PATCH | `/admin/productos`, `/admin/productos/:slug`, `/admin/productos/:id` | admin | Catálogo, variantes e imágenes |
| POST | `/admin/productos/:id/activar` · `/desactivar` | admin | Publicar u ocultar |
| PATCH | `/admin/variantes/:id/stock` | admin | Ajuste de inventario (auditado) |
| GET | `/admin/pedidos` · `/admin/pedidos/:codigo` | admin | Gestión de pedidos |
| POST | `/admin/pedidos/:codigo/confirmar-pago` | admin | Confirma una transferencia |
| POST | `/admin/pedidos/:codigo/estado` | admin | Avanza o cancela |
| GET | `/admin/clientes` · `/admin/auditoria` | admin | Clientes y registro de acciones |
| POST | `/pagos/webhook/:proveedor` | firma | Reservado para la pasarela (fase 2); hoy responde 501 |
| GET | `/salud` | público | Estado de la API y la base de datos |

Errores con un formato único: `{ "estado": 409, "codigo": "STOCK_INSUFICIENTE", "mensaje": "...", "detalles": [...] }`.

## Flujo de compra

1. El navegador envía el carrito a `POST /carrito/cotizar`; la API responde precios, stock y envío actuales.
2. En el checkout, `POST /pedidos` abre una transacción que, por cada línea, hace `UPDATE variantes SET stock = stock - n WHERE id = ? AND stock >= n`. Si alguna fila no se actualiza, revierte todo y responde `409 STOCK_INSUFICIENTE`.
3. El pedido guarda los precios del catálogo de ese momento. Transferencia queda en `PENDIENTE_PAGO` con vencimiento de 48 h; contra entrega pasa a `EN_PREPARACION`.
4. El administrador confirma el pago y avanza los estados. Cada cambio queda en `eventos_pedido` y `auditoria`.

## Decisiones

| ADR | Decisión |
|---|---|
| [0001](adr/0001-monorepo-nestjs-nextjs.md) | Monorepo con NestJS y Next.js |
| [0002](adr/0002-drizzle-postgres-pglite.md) | Drizzle con PostgreSQL y PGlite |
| [0003](adr/0003-pedidos-transaccionales.md) | Pedidos transaccionales, stock sin carreras e idempotencia |
| [0004](adr/0004-pagos-por-proveedor.md) | Pagos detrás de una interfaz de proveedor; pasarela pendiente |
| [0005](adr/0005-sesion-en-cookie.md) | Sesión JWT en cookie `httpOnly` con versión de token |
| [0006](adr/0006-despliegue.md) | Despliegue: local con Docker y opciones de nube |
