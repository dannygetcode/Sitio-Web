/** Configuración por variables de entorno, validada al arrancar. */
export type Config = {
  puerto: number;
  produccion: boolean;
  databaseUrl?: string;
  carpetaPglite?: string;
  jwtSecreto: string;
  envio: { tarifa: number; gratisDesde: number };
  horasVencimiento: number;
  admin: { email: string; password: string } | null;
  semilla: boolean;
  /** Límite de peticiones por IP. Solo se apaga en pruebas. */
  limitar: boolean;
};

export function leerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const produccion = env.NODE_ENV === 'production';
  const jwtSecreto = env.JWT_SECRETO ?? (produccion ? '' : 'solo-para-desarrollo-cambiar-en-produccion');
  if (produccion && jwtSecreto.length < 32) {
    throw new Error('JWT_SECRETO debe tener al menos 32 caracteres en producción');
  }
  return {
    puerto: Number(env.PUERTO ?? 4000),
    produccion,
    databaseUrl: env.DATABASE_URL || undefined,
    carpetaPglite: env.PGLITE_CARPETA || (produccion ? undefined : '.datos/pglite'),
    jwtSecreto,
    envio: { tarifa: Number(env.ENVIO_TARIFA ?? 12000), gratisDesde: Number(env.ENVIO_GRATIS_DESDE ?? 150000) },
    horasVencimiento: Number(env.HORAS_VENCIMIENTO_PAGO ?? 48),
    admin:
      env.ADMIN_EMAIL && env.ADMIN_PASSWORD
        ? { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }
        : produccion
          ? null
          : // Solo en desarrollo: cuenta de administración conocida para probar el panel.
            { email: 'admin@lanasdesali.local', password: 'admin-local-123' },
    semilla: env.SEMILLA !== 'false',
    limitar: env.LIMITAR_PETICIONES !== 'false',
  };
}

export const CONFIG = Symbol('CONFIG');
export const DB = Symbol('DB');
