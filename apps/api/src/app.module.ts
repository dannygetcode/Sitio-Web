import { Global, type DynamicModule, Module, type OnApplicationShutdown, Inject } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ModuloAdmin } from './admin/admin';
import { ModuloAuth } from './auth/auth';
import { ModuloCatalogo } from './catalogo/catalogo';
import { FiltroErrores } from './comun/filtro-errores';
import { GuardiaSesion } from './comun/seguridad';
import { CONFIG, type Config, DB } from './config';
import type { BaseDatos } from './db/conexion';
import { ModuloPagos } from './pagos/pagos';
import { ModuloPedidos } from './pedidos/pedidos';
import { ModuloSalud } from './salud/salud';

const BASE = Symbol('BASE');

/** Expone la configuración y la base de datos a todos los módulos. */
@Global()
@Module({})
class ModuloNucleo implements OnApplicationShutdown {
  constructor(@Inject(BASE) private readonly base: BaseDatos) {}

  static con(config: Config, base: BaseDatos): DynamicModule {
    return {
      module: ModuloNucleo,
      providers: [
        { provide: CONFIG, useValue: config },
        { provide: BASE, useValue: base },
        { provide: DB, useValue: base.db },
      ],
      exports: [CONFIG, DB],
    };
  }

  async onApplicationShutdown() {
    await this.base.cerrar();
  }
}

/**
 * La base de datos se crea antes que la app (main.ts o las pruebas) y se inyecta aquí:
 * así las pruebas usan PGlite en memoria sin tocar nada más.
 */
export function crearModuloApp(config: Config, base: BaseDatos): DynamicModule {
  return {
    module: class ModuloApp {},
    imports: [
      ModuloNucleo.con(config, base),
      JwtModule.register({ global: true, secret: config.jwtSecreto, signOptions: { expiresIn: '7d', algorithm: 'HS256' } }),
      ThrottlerModule.forRoot({
        throttlers: [{ name: 'default', ttl: 60_000, limit: config.produccion ? 120 : 1000 }],
        skipIf: () => !config.limitar,
      }),
      ModuloAuth,
      ModuloCatalogo,
      ModuloPedidos,
      ModuloPagos,
      ModuloAdmin,
      ModuloSalud,
    ],
    providers: [
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      { provide: APP_GUARD, useClass: GuardiaSesion },
      { provide: APP_FILTER, useClass: FiltroErrores },
    ],
  };
}
