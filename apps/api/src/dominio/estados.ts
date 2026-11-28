import { conflicto } from './errores';

export type EstadoPedido = 'PENDIENTE_PAGO' | 'PAGADO' | 'EN_PREPARACION' | 'ENVIADO' | 'ENTREGADO' | 'CANCELADO';
export type MetodoPago = 'NEQUI' | 'DAVIPLATA' | 'BANCOLOMBIA' | 'CONTRA_ENTREGA';

/** Transiciones permitidas (RN-04). Todo lo que no está aquí es inválido. */
export const TRANSICIONES: Record<EstadoPedido, readonly EstadoPedido[]> = {
  PENDIENTE_PAGO: ['PAGADO', 'CANCELADO'],
  PAGADO: ['EN_PREPARACION', 'CANCELADO'],
  EN_PREPARACION: ['ENVIADO', 'CANCELADO'],
  ENVIADO: ['ENTREGADO'],
  ENTREGADO: [],
  CANCELADO: [],
};

export function puedeCambiar(de: EstadoPedido, a: EstadoPedido): boolean {
  return TRANSICIONES[de].includes(a);
}

export function exigirTransicion(de: EstadoPedido, a: EstadoPedido): void {
  if (!puedeCambiar(de, a)) {
    throw conflicto('TRANSICION_INVALIDA', `Un pedido ${legible(de)} no puede pasar a ${legible(a)}`, { de, a });
  }
}

/** El stock vuelve al inventario si se cancela antes de despachar. */
export function devuelveStock(de: EstadoPedido, a: EstadoPedido): boolean {
  return a === 'CANCELADO' && de !== 'ENVIADO' && de !== 'ENTREGADO';
}

/** Contra entrega no espera pago: va directo a preparación. */
export function estadoInicial(metodo: MetodoPago): EstadoPedido {
  return metodo === 'CONTRA_ENTREGA' ? 'EN_PREPARACION' : 'PENDIENTE_PAGO';
}

export function cancelablePorCliente(estado: EstadoPedido): boolean {
  return estado === 'PENDIENTE_PAGO';
}

const NOMBRES: Record<EstadoPedido, string> = {
  PENDIENTE_PAGO: 'pendiente de pago',
  PAGADO: 'pagado',
  EN_PREPARACION: 'en preparación',
  ENVIADO: 'enviado',
  ENTREGADO: 'entregado',
  CANCELADO: 'cancelado',
};

export const legible = (e: EstadoPedido) => NOMBRES[e];

export const ESTADOS: EstadoPedido[] = ['PENDIENTE_PAGO', 'PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO', 'CANCELADO'];
