# ADR 0003. Pedidos transaccionales, stock sin carreras e idempotencia

- **Estado:** aceptada · **Fecha:** 2026-11-28

## Contexto
Dos clientes pueden comprar la última unidad al mismo tiempo, y un cliente puede enviar el checkout dos veces (doble clic, red lenta).

## Decisión
1. **Descuento condicional dentro de una transacción**: `UPDATE variantes SET stock = stock - :n WHERE id = :id AND stock >= :n`. Si una línea no se actualiza, la transacción se revierte y se responde `409 STOCK_INSUFICIENTE`. La restricción `CHECK (stock >= 0)` es la última defensa.
2. **Precios desde el catálogo**, nunca desde el navegador, congelados en el pedido.
3. **Idempotencia**: el checkout exige la cabecera `Idempotency-Key`. Hay un índice único `(usuario_id, idempotencia)`; repetir la misma clave devuelve el pedido ya creado.
4. **Máquina de estados** en código puro (`dominio/estados.ts`), con transiciones permitidas explícitas y un evento por cada cambio.

## Consecuencias
- No se sobrevende ni se duplican pedidos, sin bloqueos largos.
- El stock queda reservado mientras el pedido espera el pago; por eso los pedidos vencidos se cancelan solos (RN-05).
