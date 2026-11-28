import { Controller, HttpCode, Module, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ErrorDominio } from '../dominio/errores';
import type { MetodoPago } from '../dominio/estados';

/**
 * Contrato para cualquier forma de cobro (ADR 0004). Conectar una pasarela (Wompi, Mercado Pago)
 * es implementar esta interfaz y registrar su webhook; el flujo del pedido no cambia.
 */
export interface ProveedorPago {
  readonly metodos: MetodoPago[];
  /** Qué debe hacer el cliente para pagar este pedido. */
  instrucciones(pedido: { codigo: string; total: number }): Instrucciones;
}

export type Instrucciones = { titulo: string; pasos: string[]; cuenta?: string };

const cop = (n: number) => `$${n.toLocaleString('es-CO')}`;

/** Fase 1: transferencias que confirma el administrador desde el panel. */
export const transferencia: ProveedorPago = {
  metodos: ['NEQUI', 'DAVIPLATA', 'BANCOLOMBIA'],
  instrucciones: ({ codigo, total }) => ({
    titulo: 'Paga por transferencia',
    pasos: [
      `Transfiere ${cop(total)} a la cuenta de la tienda.`,
      `Escribe el código ${codigo} en la descripción de la transferencia.`,
      'Envía el comprobante por WhatsApp. Confirmamos el pago en menos de 24 horas hábiles.',
      'Si no recibimos el pago en 48 horas, el pedido se cancela y los productos vuelven a estar disponibles.',
    ],
    cuenta: process.env.CUENTA_PAGOS ?? 'Nequi / Daviplata / Bancolombia: los datos se envían por WhatsApp',
  }),
};

export const contraEntrega: ProveedorPago = {
  metodos: ['CONTRA_ENTREGA'],
  instrucciones: ({ total }) => ({
    titulo: 'Pagas al recibir',
    pasos: [`Ten listos ${cop(total)} en efectivo para la persona de la transportadora.`, 'Te avisamos cuando el pedido salga.'],
  }),
};

export function instruccionesPara(metodo: MetodoPago, pedido: { codigo: string; total: number }): Instrucciones {
  const proveedor = [transferencia, contraEntrega].find((p) => p.metodos.includes(metodo));
  return proveedor!.instrucciones(pedido);
}

@ApiTags('pagos')
@Controller('pagos')
export class ControladorPagos {
  /** Reservado para la pasarela (fase 2). Responde 501 hasta que haya un proveedor configurado. */
  @Post('webhook/:proveedor')
  @HttpCode(501)
  webhook(@Param('proveedor') proveedor: string) {
    throw new ErrorDominio(501, 'PASARELA_NO_CONFIGURADA', `No hay una pasarela "${proveedor}" configurada`);
  }
}

@Module({ controllers: [ControladorPagos] })
export class ModuloPagos {}
