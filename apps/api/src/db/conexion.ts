import path from 'node:path';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as esquema from './esquema';

/** Tipo común a los dos controladores (node-postgres y PGlite): mismo API, mismas transacciones. */
export type Db = PgDatabase<PgQueryResultHKT, typeof esquema>;

export type BaseDatos = { db: Db; cerrar: () => Promise<void>; motor: 'postgres' | 'pglite' };

const MIGRACIONES = path.join(__dirname, 'migraciones');

/**
 * Con DATABASE_URL usa PostgreSQL (producción, Docker). Sin ella usa PGlite:
 * PostgreSQL real en WebAssembly, en memoria o en la carpeta indicada (ADR 0002).
 */
export async function crearBaseDatos(opciones: { url?: string; carpetaPglite?: string } = {}): Promise<BaseDatos> {
  if (opciones.url) {
    const { Pool } = await import('pg');
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    const pool = new Pool({ connectionString: opciones.url, max: 10 });
    const db = drizzle(pool, { schema: esquema });
    await migrate(db, { migrationsFolder: MIGRACIONES });
    return { db: db as unknown as Db, cerrar: () => pool.end(), motor: 'postgres' };
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  const cliente = new PGlite(opciones.carpetaPglite);
  const db = drizzle(cliente, { schema: esquema });
  await migrate(db, { migrationsFolder: MIGRACIONES });
  return { db: db as unknown as Db, cerrar: () => cliente.close(), motor: 'pglite' };
}
