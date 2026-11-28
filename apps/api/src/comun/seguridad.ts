import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import type { Request } from 'express';
import { DB } from '../config';
import type { Db } from '../db/conexion';
import { usuarios } from '../db/esquema';
import { prohibido } from '../dominio/errores';

export const COOKIE_SESION = 'lanas_sesion';
export type Rol = 'CLIENTE' | 'ADMIN';
export type UsuarioSesion = { id: number; email: string; nombre: string; rol: Rol };
type Carga = { sub: number; v: number };

const ROLES = 'roles';
/** Exige sesión. Sin argumentos, cualquier rol; con argumentos, solo esos roles. */
export const Autenticado = (...roles: Rol[]) => SetMetadata(ROLES, roles);

export const UsuarioActual = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Request & { usuario: UsuarioSesion }>().usuario,
);

@Injectable()
export class GuardiaSesion implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @Inject(DB) private readonly db: Db,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (roles === undefined) return true; // ruta pública

    const req = ctx.switchToHttp().getRequest<Request & { usuario?: UsuarioSesion }>();
    const token: string | undefined = req.cookies?.[COOKIE_SESION];
    if (!token) throw new UnauthorizedException('Inicia sesión para continuar');

    let carga: Carga;
    try {
      carga = await this.jwt.verifyAsync<Carga>(token);
    } catch {
      throw new UnauthorizedException('Tu sesión venció, inicia sesión de nuevo');
    }
    // La versión del token permite cerrar sesión de verdad (ADR 0005).
    const [u] = await this.db.select().from(usuarios).where(eq(usuarios.id, carga.sub));
    if (!u || u.versionToken !== carga.v) throw new UnauthorizedException('Tu sesión ya no es válida');
    if (roles.length > 0 && !roles.includes(u.rol)) throw prohibido();

    req.usuario = { id: u.id, email: u.email, nombre: u.nombre, rol: u.rol };
    return true;
  }
}
