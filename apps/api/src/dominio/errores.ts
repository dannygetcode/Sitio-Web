/** Error de negocio con código estable para el cliente y estado HTTP. */
export class ErrorDominio extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
    readonly detalles?: unknown,
  ) {
    super(mensaje);
  }
}

export const noEncontrado = (que: string) => new ErrorDominio(404, 'NO_ENCONTRADO', `${que} no existe`);
export const conflicto = (codigo: string, mensaje: string, detalles?: unknown) =>
  new ErrorDominio(409, codigo, mensaje, detalles);
export const prohibido = (mensaje = 'No tienes permiso para esta acción') =>
  new ErrorDominio(403, 'PROHIBIDO', mensaje);
export const invalido = (codigo: string, mensaje: string, detalles?: unknown) =>
  new ErrorDominio(422, codigo, mensaje, detalles);
