import { Controller, Get, Inject, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { sql } from 'drizzle-orm';
import { DB } from '../config';
import type { Db } from '../db/conexion';

@ApiTags('salud')
@Controller('salud')
@SkipThrottle()
export class ControladorSalud {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Para el healthcheck de Docker y del balanceador: responde 200 solo si la base de datos contesta. */
  @Get()
  async salud() {
    const inicio = Date.now();
    await this.db.execute(sql`select 1`);
    return { estado: 'ok', baseDatosMs: Date.now() - inicio, version: process.env.npm_package_version ?? 'dev' };
  }
}

@Module({ controllers: [ControladorSalud] })
export class ModuloSalud {}
