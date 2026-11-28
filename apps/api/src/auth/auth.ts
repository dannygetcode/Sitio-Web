import { Body, Controller, Get, HttpCode, Inject, Injectable, Module, Post, Res } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import bcrypt from 'bcryptjs';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { eq, sql } from 'drizzle-orm';
import type { Response } from 'express';
import { Autenticado, COOKIE_SESION, UsuarioActual, type UsuarioSesion } from '../comun/seguridad';
import { CONFIG, type Config, DB } from '../config';
import type { Db } from '../db/conexion';
import { usuarios } from '../db/esquema';
import { conflicto, ErrorDominio } from '../dominio/errores';

export class RegistroDto {
  @ApiProperty({ example: 'ana@correo.com' }) @IsEmail({}, { message: 'Correo inválido' }) @MaxLength(160)
  email: string;
  @ApiProperty({ example: 'Ana Pérez' }) @IsString() @MinLength(2) @MaxLength(120)
  nombre: string;
  @ApiProperty({ example: 'clave-segura-123', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(72)
  password: string;
  @ApiProperty({ required: false, example: '3001234567' }) @IsOptional() @Matches(/^\+?[0-9 ]{7,15}$/)
  telefono?: string;
}

export class LoginDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @MaxLength(72) password: string;
}

const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;
// Hash real para comparar cuando el correo no existe: el tiempo de respuesta es el mismo.
const HASH_SIN_USUARIO = bcrypt.hashSync('sin-usuario', 12);

@Injectable()
export class ServicioAuth {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly jwt: JwtService,
  ) {}

  async registrar(dto: RegistroDto) {
    const email = dto.email.trim().toLowerCase();
    const [existe] = await this.db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email));
    if (existe) throw conflicto('EMAIL_EN_USO', 'Ya existe una cuenta con ese correo');
    const [u] = await this.db
      .insert(usuarios)
      .values({ email, nombre: dto.nombre.trim(), telefono: dto.telefono, hash: await bcrypt.hash(dto.password, 12) })
      .returning();
    return this.emitir(u);
  }

  async iniciarSesion(dto: LoginDto) {
    const [u] = await this.db.select().from(usuarios).where(eq(usuarios.email, dto.email.trim().toLowerCase()));
    // Mismo mensaje y mismo costo de bcrypt exista o no el correo: no revela qué cuentas existen.
    const ok = await bcrypt.compare(dto.password, u?.hash ?? HASH_SIN_USUARIO);
    if (!u || !ok) throw new ErrorDominio(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos');
    return this.emitir(u);
  }

  /** Invalida todas las sesiones del usuario subiendo su versión de token. */
  async cerrarSesion(id: number) {
    await this.db
      .update(usuarios)
      .set({ versionToken: sql`${usuarios.versionToken} + 1` })
      .where(eq(usuarios.id, id));
  }

  private async emitir(u: typeof usuarios.$inferSelect) {
    const token = await this.jwt.signAsync({ sub: u.id, v: u.versionToken });
    return { token, usuario: { id: u.id, email: u.email, nombre: u.nombre, rol: u.rol } };
  }
}

@ApiTags('auth')
@Controller('auth')
export class ControladorAuth {
  constructor(
    private readonly auth: ServicioAuth,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Post('registro')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async registro(@Body() dto: RegistroDto, @Res({ passthrough: true }) res: Response) {
    const { token, usuario } = await this.auth.registrar(dto);
    this.ponerCookie(res, token);
    return usuario;
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const { token, usuario } = await this.auth.iniciarSesion(dto);
    this.ponerCookie(res, token);
    return usuario;
  }

  @Post('logout')
  @HttpCode(204)
  @Autenticado()
  async logout(@UsuarioActual() u: UsuarioSesion, @Res({ passthrough: true }) res: Response) {
    await this.auth.cerrarSesion(u.id);
    res.clearCookie(COOKIE_SESION, { path: '/' });
  }

  @Get('yo')
  @Autenticado()
  yo(@UsuarioActual() u: UsuarioSesion) {
    return u;
  }

  private ponerCookie(res: Response, token: string) {
    res.cookie(COOKIE_SESION, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.produccion,
      maxAge: SIETE_DIAS,
      path: '/',
    });
  }
}

@Module({ controllers: [ControladorAuth], providers: [ServicioAuth], exports: [ServicioAuth] })
export class ModuloAuth {}
