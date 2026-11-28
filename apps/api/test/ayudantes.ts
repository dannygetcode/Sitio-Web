import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { crearModuloApp } from '../src/app.module';
import { leerConfig } from '../src/config';
import { configurarApp } from '../src/configurar';
import { type BaseDatos, crearBaseDatos } from '../src/db/conexion';
import { variantes } from '../src/db/esquema';
import { sembrar } from '../src/db/semilla';

export const ADMIN = { email: 'admin@prueba.co', password: 'admin-prueba-123' };

export type Entorno = { app: INestApplication; base: BaseDatos; http: () => ReturnType<typeof request> };

/** App completa sobre PGlite en memoria con el catálogo inicial. Cada archivo de prueba tiene la suya. */
export async function crearEntorno(env: Record<string, string> = {}): Promise<Entorno> {
  const config = leerConfig({ NODE_ENV: 'test', LIMITAR_PETICIONES: 'false', ...env } as NodeJS.ProcessEnv);
  const base = await crearBaseDatos({ url: await baseDePrueba() });
  await sembrar(base.db, ADMIN);
  const modulo = await Test.createTestingModule({ imports: [crearModuloApp(config, base)] }).compile();
  const app = configurarApp(modulo.createNestApplication());
  await app.init();
  return { app, base, http: () => request(app.getHttpServer()) };
}

/**
 * Con TEST_DATABASE_URL (CI) cada archivo crea su propia base en un PostgreSQL real, para que las pruebas
 * de concurrencia ejerciten bloqueos reales. Sin ella usa PGlite en memoria.
 */
async function baseDePrueba(): Promise<string | undefined> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return undefined;
  const { Client } = await import('pg');
  const nombre = `prueba_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const c = new Client({ connectionString: url });
  await c.connect();
  await c.query(`create database ${nombre}`);
  await c.end();
  const u = new URL(url);
  u.pathname = `/${nombre}`;
  return u.toString();
}

let n = 0;
/** Registra un cliente nuevo y devuelve un agente con su cookie de sesión. */
export async function cliente(e: Entorno, nombre = 'Cliente') {
  const agente = request.agent(e.app.getHttpServer());
  const email = `cliente${++n}-${Date.now()}@prueba.co`;
  const r = await agente.post('/api/auth/registro').send({ email, nombre, password: 'clave-segura-1' }).expect(201);
  return { agente, email, id: r.body.id as number };
}

export async function admin(e: Entorno) {
  const agente = request.agent(e.app.getHttpServer());
  await agente.post('/api/auth/login').send(ADMIN).expect(200);
  return agente;
}

export const DIRECCION = {
  nombre: 'Ana Pérez',
  telefono: '3001234567',
  departamento: 'Cundinamarca',
  ciudad: 'Bogotá',
  direccion: 'Calle 1 # 2-3',
};

export async function varianteDe(e: Entorno, slug: string, talla = 'Única') {
  const r = await e.http().get(`/api/catalogo/productos/${slug}`).expect(200);
  return r.body.variantes.find((v: { talla: string }) => v.talla === talla) as { id: number; stock: number; sku: string };
}

export async function stock(e: Entorno, varianteId: number) {
  const [v] = await e.base.db.select({ stock: variantes.stock }).from(variantes).where(eq(variantes.id, varianteId));
  return v.stock;
}

export async function fijarStock(e: Entorno, varianteId: number, valor: number) {
  await e.base.db.update(variantes).set({ stock: valor }).where(eq(variantes.id, varianteId));
}

export const clave = () => `prueba-${Math.random().toString(36).slice(2)}-${Date.now()}`;
