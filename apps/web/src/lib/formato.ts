import type { EstadoPedido, MetodoPago } from './tipos';

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const cop = (n: number) => pesos.format(n);

const fechaCorta = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' });
const fechaHora = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Bogota',
});
export const fecha = (iso: string) => fechaCorta.format(new Date(iso));
export const fechaYHora = (iso: string) => fechaHora.format(new Date(iso));

export const ESTADOS: Record<EstadoPedido, { texto: string; clase: string }> = {
  PENDIENTE_PAGO: { texto: 'Pendiente de pago', clase: 'bg-amber-50 text-amber-800 ring-amber-200' },
  PAGADO: { texto: 'Pagado', clase: 'bg-sky-50 text-sky-800 ring-sky-200' },
  EN_PREPARACION: { texto: 'En preparación', clase: 'bg-indigo-50 text-indigo-800 ring-indigo-200' },
  ENVIADO: { texto: 'Enviado', clase: 'bg-violet-50 text-violet-800 ring-violet-200' },
  ENTREGADO: { texto: 'Entregado', clase: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  CANCELADO: { texto: 'Cancelado', clase: 'bg-stone-100 text-stone-600 ring-stone-200' },
};

export const METODOS: Record<MetodoPago, string> = {
  NEQUI: 'Nequi',
  DAVIPLATA: 'Daviplata',
  BANCOLOMBIA: 'Transferencia Bancolombia',
  CONTRA_ENTREGA: 'Pago contra entrega',
};
