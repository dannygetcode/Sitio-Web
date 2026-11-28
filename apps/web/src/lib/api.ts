// Cliente para el navegador: mismo origen, la cookie de sesión viaja sola.

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
    readonly detalles?: unknown,
  ) {
    super(mensaje);
  }
}

export async function api<T>(ruta: string, opciones: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...resto } = opciones;
  let r: Response;
  try {
    r = await fetch(`/api${ruta}`, {
      ...resto,
      credentials: 'same-origin',
      headers: { ...(json === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: json === undefined ? resto.body : JSON.stringify(json),
    });
  } catch {
    throw new ErrorApi(0, 'SIN_CONEXION', 'No hay conexión con la tienda. Revisa tu internet e inténtalo de nuevo.');
  }
  if (r.status === 204) return undefined as T;
  const cuerpo = await r.json().catch(() => null);
  if (!r.ok) {
    throw new ErrorApi(r.status, cuerpo?.codigo ?? 'ERROR', cuerpo?.mensaje ?? 'Algo salió mal', cuerpo?.detalles);
  }
  return cuerpo as T;
}

/** Mensaje para mostrar: usa el primer detalle de validación si la API lo envió. */
export function mensajeDe(e: unknown): string {
  if (e instanceof ErrorApi) {
    if (e.codigo === 'DATOS_INVALIDOS' && Array.isArray(e.detalles)) return String(e.detalles[0]);
    return e.message;
  }
  return 'Algo salió mal. Inténtalo de nuevo.';
}
