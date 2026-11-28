# ADR 0004. Pagos detrás de una interfaz de proveedor

- **Estado:** aceptada · **Fecha:** 2026-11-28

## Contexto
Las pasarelas (Wompi, Mercado Pago, PayU) cobran comisión y exigen registro del comercio. Hoy la tienda vende por transferencia (Nequi, Daviplata, Bancolombia) y contra entrega.

## Decisión
- Interfaz `ProveedorPago` con `iniciar(pedido)` y `verificarWebhook(cabeceras, cuerpo)`.
- Fase 1: `PagoManual` (transferencia que confirma el administrador) y `ContraEntrega`.
- La ruta `POST /api/pagos/webhook/:proveedor` existe y verifica la firma, pero no hay proveedor activo.
- Cada intento queda en la tabla `pagos`, separada del pedido.

## Consecuencias
- Conectar una pasarela es implementar un proveedor y configurar sus claves; el resto del flujo no cambia.
- Mientras tanto, el administrador confirma las transferencias desde el panel.
