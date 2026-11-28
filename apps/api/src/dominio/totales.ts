import { invalido } from './errores';

export const LIMITES = { unidadesPorVariante: 10, lineasPorPedido: 20 } as const;

export type ReglasEnvio = { tarifa: number; gratisDesde: number };

export type Linea = { varianteId: number; cantidad: number };

/** Une líneas repetidas de la misma variante y valida los límites (RN-06). */
export function normalizarLineas(lineas: Linea[]): Linea[] {
  const porVariante = new Map<number, number>();
  for (const l of lineas) {
    if (!Number.isInteger(l.cantidad) || l.cantidad < 1) {
      throw invalido('CANTIDAD_INVALIDA', 'La cantidad debe ser un entero mayor que cero');
    }
    porVariante.set(l.varianteId, (porVariante.get(l.varianteId) ?? 0) + l.cantidad);
  }
  if (porVariante.size === 0) throw invalido('CARRITO_VACIO', 'El carrito está vacío');
  if (porVariante.size > LIMITES.lineasPorPedido) {
    throw invalido('DEMASIADAS_LINEAS', `Máximo ${LIMITES.lineasPorPedido} productos distintos por pedido`);
  }
  const resultado = [...porVariante].map(([varianteId, cantidad]) => ({ varianteId, cantidad }));
  const excedida = resultado.find((l) => l.cantidad > LIMITES.unidadesPorVariante);
  if (excedida) {
    throw invalido('CANTIDAD_EXCEDIDA', `Máximo ${LIMITES.unidadesPorVariante} unidades por producto`, excedida);
  }
  return resultado;
}

export function calcularTotales(lineas: { precio: number; cantidad: number }[], envio: ReglasEnvio) {
  const subtotal = lineas.reduce((s, l) => s + l.precio * l.cantidad, 0);
  const costoEnvio = subtotal === 0 || subtotal >= envio.gratisDesde ? 0 : envio.tarifa;
  return { subtotal, envio: costoEnvio, total: subtotal + costoEnvio, faltaParaEnvioGratis: Math.max(0, envio.gratisDesde - subtotal) };
}

/** Código legible para el cliente: LS-AAMMDD-XXXXXX, sin caracteres ambiguos. */
export function generarCodigo(fecha = new Date(), aleatorio = Math.random): string {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const sufijo = Array.from({ length: 6 }, () => alfabeto[Math.floor(aleatorio() * alfabeto.length)]).join('');
  const d = fecha.toISOString().slice(2, 10).replaceAll('-', '');
  return `LS-${d}-${sufijo}`;
}
