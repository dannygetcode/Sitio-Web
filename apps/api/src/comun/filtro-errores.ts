import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { ErrorDominio } from '../dominio/errores';

/** Todas las respuestas de error tienen la misma forma: { estado, codigo, mensaje, detalles? }. */
@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly log = new Logger('Errores');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (error instanceof ErrorDominio) {
      return res.status(error.estado).json({
        estado: error.estado,
        codigo: error.codigo,
        mensaje: error.message,
        ...(error.detalles === undefined ? {} : { detalles: error.detalles }),
      });
    }

    if (error instanceof HttpException) {
      const estado = error.getStatus();
      const cuerpo = error.getResponse() as string | { message?: string | string[] };
      const mensajes = typeof cuerpo === 'string' ? [cuerpo] : [cuerpo.message ?? error.message].flat();
      return res.status(estado).json({
        estado,
        codigo: CODIGOS[estado] ?? 'ERROR',
        mensaje: estado === 400 ? 'Datos inválidos' : String(mensajes[0]),
        ...(estado === 400 ? { detalles: mensajes } : {}),
      });
    }

    // Restricciones de PostgreSQL que se escapan de las validaciones previas (carreras poco probables).
    const pg = codigoPostgres(error);
    if (pg === '23505') return res.status(409).json({ estado: 409, codigo: 'DUPLICADO', mensaje: 'El registro ya existe' });
    if (pg === '23514') return res.status(409).json({ estado: 409, codigo: 'RESTRICCION', mensaje: 'La operación deja datos inválidos' });

    this.log.error(error instanceof Error ? error.stack : String(error));
    return res.status(500).json({ estado: 500, codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado' });
  }
}

const CODIGOS: Record<number, string> = {
  400: 'DATOS_INVALIDOS',
  401: 'NO_AUTENTICADO',
  403: 'PROHIBIDO',
  404: 'NO_ENCONTRADO',
  429: 'DEMASIADAS_PETICIONES',
};

function codigoPostgres(e: unknown): string | undefined {
  const x = e as { code?: string; cause?: { code?: string } } | undefined;
  return x?.code ?? x?.cause?.code;
}
