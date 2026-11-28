import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { crearModuloApp } from './app.module';
import { leerConfig } from './config';
import { configurarApp } from './configurar';
import { crearBaseDatos } from './db/conexion';
import { sembrar } from './db/semilla';

async function arrancar() {
  const config = leerConfig();
  const base = await crearBaseDatos({ url: config.databaseUrl, carpetaPglite: config.carpetaPglite });
  if (config.semilla) await sembrar(base.db, config.admin);

  const app = await NestFactory.create(crearModuloApp(config, base), { bufferLogs: false });
  app.enableShutdownHooks();
  // Detrás de un proxy (Next en desarrollo, Caddy/Nginx en producción): IP real para el límite de peticiones.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  configurarApp(app, { swagger: true });
  await app.listen(config.puerto);
  Logger.log(`API en http://localhost:${config.puerto}/api (base: ${base.motor}, docs: /api/docs)`, 'Arranque');
}

arrancar().catch((e) => {
  console.error(e);
  process.exit(1);
});
