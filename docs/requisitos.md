# Requerimientos de Lanas de Sali

Tienda en línea de prendas de lana tejidas a mano (conjuntos, guantes y chalecos). La versión original, guardada en la etiqueta [`v0-original`](https://github.com/dannygetcode/Sitio-Web/tree/v0-original), era un sitio estático: mostraba productos, pero no permitía comprar ni administrar nada.

## 1. Problemas de la versión original

| # | Problema | Consecuencia |
|---|---|---|
| P1 | No hay backend ni base de datos | No se puede comprar, el carrito se pierde al recargar |
| P2 | Productos y precios escritos en 10 archivos HTML | Cambiar un precio exige editar código; ya había inconsistencias |
| P3 | El carrito no maneja cantidades, totales ni stock | Se podría "vender" lo que no hay |
| P4 | No hay panel de administración | Quien administra la tienda no puede ver pedidos ni actualizar inventario |
| P5 | El "Registro" no envía datos | No hay cuentas ni historial de compras |
| P6 | Imágenes de 7 MB y `node_modules` en Git | Repositorio de 200 MB y páginas muy lentas en celular |

## 2. Actores

| Actor | Descripción |
|---|---|
| Visitante | Navega el catálogo y arma el carrito sin cuenta |
| Cliente | Tiene cuenta; compra y consulta sus pedidos |
| Administrador | Gestiona catálogo, inventario, pedidos y pagos |
| Pasarela de pago | Sistema externo (fase futura): confirma pagos con tarjeta o PSE |

## 3. Requisitos funcionales

### Catálogo

- **RF-01** Listar productos activos con imagen, precio y disponibilidad. Filtrar por categoría y buscar por nombre.
- **RF-02** Ver el detalle de un producto: galería, descripción, cuidados, tallas y stock de cada talla.
- **RF-03** Los productos sin stock se muestran como "Agotado" y no se pueden agregar al carrito.

### Carrito y compra

- **RF-04** Agregar, quitar y cambiar cantidades en el carrito. El carrito persiste en el navegador.
- **RF-05** El checkout exige cuenta. El servidor **recalcula precios y verifica stock**; nunca confía en los valores del navegador.
- **RF-06** Crear el pedido con dirección de envío y método de pago. El stock se descuenta en la misma transacción.
- **RF-07** Reintentar el envío del checkout no duplica el pedido (clave de idempotencia).
- **RF-08** Métodos de pago de la fase 1: transferencia por Nequi, Daviplata o Bancolombia (la confirma el administrador) y pago contra entrega. Las pasarelas con tarjeta o PSE quedan diseñadas pero pendientes, porque tienen costo.
- **RF-09** Envío: tarifa fija y envío gratis desde un monto mínimo, ambos configurables.

### Cuenta del cliente

- **RF-10** Registro, inicio y cierre de sesión.
- **RF-11** Ver el historial de pedidos y el estado de cada uno.
- **RF-12** Cancelar un pedido propio mientras esté pendiente de pago. El stock se devuelve.

### Administración

- **RF-13** Panel con ventas del periodo, pedidos por estado y productos con poco stock.
- **RF-14** Crear, editar, activar y desactivar productos y variantes; ajustar stock.
- **RF-15** Listar y filtrar pedidos; ver el detalle; confirmar pagos; avanzar el estado (en preparación, enviado con número de guía, entregado) o cancelar.
- **RF-16** Listar clientes con su número de pedidos y total comprado.
- **RF-17** Cada acción del administrador queda en un registro de auditoría (quién, qué, cuándo).

## 4. Reglas de negocio

| Regla | Detalle |
|---|---|
| RN-01 Moneda | Pesos colombianos (COP) como enteros, sin decimales |
| RN-02 Precio del pedido | Se toma del catálogo al crear el pedido y queda congelado en el pedido |
| RN-03 Stock | Nunca negativo. Se descuenta al crear el pedido y se devuelve al cancelarlo |
| RN-04 Estados del pedido | `PENDIENTE_PAGO → PAGADO → EN_PREPARACION → ENVIADO → ENTREGADO`. Cancelable solo desde `PENDIENTE_PAGO` o `PAGADO`. Contra entrega empieza en `EN_PREPARACION` |
| RN-05 Pedidos vencidos | Un pedido por transferencia sin pagar en 48 h se cancela y devuelve el stock |
| RN-06 Límites | Máximo 10 unidades por variante y 20 líneas por pedido |

## 5. Requisitos no funcionales

| Id | Requisito |
|---|---|
| RNF-01 Seguridad | Contraseñas con bcrypt, sesión en cookie `httpOnly` y `SameSite=Lax`, roles en el servidor, límite de intentos de inicio de sesión, cabeceras de seguridad |
| RNF-02 Integridad | Las operaciones de pedido y stock son transaccionales y no admiten condiciones de carrera |
| RNF-03 Validación | Toda entrada se valida en la API; los errores devuelven un formato uniforme |
| RNF-04 Rendimiento | Imágenes en WebP de menos de 300 KB y páginas de catálogo renderizadas en el servidor |
| RNF-05 Accesibilidad | Navegación por teclado, textos alternativos y contraste AA |
| RNF-06 Pruebas | Pruebas unitarias del dominio, de integración de la API contra PostgreSQL y de punta a punta del flujo de compra |
| RNF-07 Portabilidad | Corre en local sin instalar PostgreSQL (PGlite) y con un comando en Docker |
| RNF-08 Documentación | API documentada con OpenAPI; decisiones en ADRs |

## 6. Fuera de alcance (fase 1)

- Cobro con tarjeta o PSE (diseñado con una interfaz `ProveedorPago`, pendiente por costo).
- Envío de correos (los eventos quedan registrados para conectarlos después).
- Subida de fotos desde el panel (requiere almacenamiento de objetos); hoy se indican rutas o URL.
- Recuperación y cambio de contraseña (depende del envío de correos).
