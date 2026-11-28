import { Body, Controller, Get, HttpCode, Inject, Injectable, Module, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { and, count, desc, eq, gte, ilike, inArray, or, type SQL, sql, sum } from 'drizzle-orm';
import { ModuloCatalogo, ServicioCatalogo } from '../catalogo/catalogo';
import { Autenticado, UsuarioActual, type UsuarioSesion } from '../comun/seguridad';
import { DB } from '../config';
import type { Db } from '../db/conexion';
import { auditoria, categorias, imagenes, pedidos, productos, usuarios, variantes } from '../db/esquema';
import { conflicto, invalido, noEncontrado } from '../dominio/errores';
import { type EstadoPedido, ESTADOS } from '../dominio/estados';
import { ModuloPedidos, ServicioPedidos } from '../pedidos/pedidos';

// ---------- DTOs ----------

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class VarianteDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() id?: number;
  @ApiProperty({ example: 'M' }) @IsString() @MinLength(1) @MaxLength(20) talla: string;
  @ApiProperty() @IsInt() @Min(0) @Max(100_000) stock: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() activo?: boolean;
}

export class ImagenDto {
  @ApiProperty({ example: '/productos/conjunto-de-lana-rojo-1.webp' })
  @Matches(/^(\/productos\/[\w.-]+|https:\/\/[^\s]+)$/, { message: 'URL de imagen inválida' })
  @MaxLength(300)
  url: string;
  @ApiProperty() @IsString() @MaxLength(200) alt: string;
}

export class ProductoDto {
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(140) nombre: string;
  @ApiProperty({ example: 'conjunto-de-lana-azul' }) @Matches(SLUG, { message: 'Slug inválido: minúsculas, números y guiones' }) @MaxLength(140)
  slug: string;
  @ApiProperty() @IsString() @MinLength(10) @MaxLength(4000) descripcion: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) cuidados?: string;
  @ApiProperty({ description: 'Pesos colombianos, entero' }) @IsInt() @Min(1000) @Max(50_000_000) precio: number;
  @ApiProperty({ example: 'conjuntos' }) @IsString() categoria: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() activo?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() destacado?: boolean;
  @ApiProperty({ type: [VarianteDto] }) @ValidateNested({ each: true }) @Type(() => VarianteDto) @ArrayMaxSize(20)
  variantes: VarianteDto[];
  @ApiProperty({ type: [ImagenDto] }) @ValidateNested({ each: true }) @Type(() => ImagenDto) @ArrayMaxSize(10)
  imagenes: ImagenDto[];
}

export class StockDto {
  @ApiProperty() @IsInt() @Min(0) @Max(100_000) stock: number;
}

export class FiltroPedidosDto {
  @ApiPropertyOptional({ enum: ESTADOS }) @IsOptional() @IsIn(ESTADOS) estado?: EstadoPedido;
  @ApiPropertyOptional({ description: 'Código, correo o nombre' }) @IsOptional() @IsString() @MaxLength(80) q?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) pagina = 1;
}

export class ConfirmarPagoDto {
  @ApiPropertyOptional({ description: 'Número de la transferencia' }) @IsOptional() @IsString() @MaxLength(80) referencia?: string;
}

export class CambioEstadoDto {
  @ApiProperty({ enum: ESTADOS }) @IsIn(ESTADOS) estado: EstadoPedido;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) guia?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) nota?: string;
}

export class PaginaDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) pagina = 1;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) q?: string;
}

const POR_PAGINA = 20;
const limpio = (q: string) => `%${q.replace(/[%_\\]/g, '')}%`;

// ---------- Servicio ----------

@Injectable()
export class ServicioAdmin {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly catalogo: ServicioCatalogo,
    private readonly pedidos: ServicioPedidos,
  ) {}

  async resumen() {
    await this.pedidos.revisarVencidos();
    const hace30 = new Date(Date.now() - 30 * 86_400_000);
    const [porEstado, [ventas], bajoStock, recientes, [clientes]] = await Promise.all([
      this.db.select({ estado: pedidos.estado, cantidad: count() }).from(pedidos).groupBy(pedidos.estado),
      this.db
        .select({ total: sum(pedidos.total).mapWith(Number), cantidad: count() })
        .from(pedidos)
        .where(and(gte(pedidos.creado, hace30), inArray(pedidos.estado, ['PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO']))),
      this.db
        .select({ sku: variantes.sku, talla: variantes.talla, stock: variantes.stock, producto: productos.nombre, slug: productos.slug })
        .from(variantes)
        .innerJoin(productos, eq(variantes.productoId, productos.id))
        .where(and(eq(variantes.activo, true), eq(productos.activo, true), sql`${variantes.stock} <= 3`))
        .orderBy(variantes.stock),
      this.listarPedidos({ pagina: 1 }).then((r) => r.pedidos.slice(0, 5)),
      this.db.select({ cantidad: count() }).from(usuarios).where(eq(usuarios.rol, 'CLIENTE')),
    ]);
    const estados = Object.fromEntries(ESTADOS.map((e) => [e, 0])) as Record<EstadoPedido, number>;
    for (const f of porEstado) estados[f.estado] = f.cantidad;
    return {
      ventas30Dias: { total: ventas.total ?? 0, pedidos: ventas.cantidad },
      porConfirmarPago: estados.PENDIENTE_PAGO,
      porDespachar: estados.PAGADO + estados.EN_PREPARACION,
      estados,
      bajoStock,
      recientes,
      clientes: clientes.cantidad,
    };
  }

  // --- Productos ---

  listarProductos(q?: string, pagina = 1) {
    return this.catalogo.listar({ q, pagina, porPagina: 48 }, true);
  }

  detalleProducto(slug: string) {
    return this.catalogo.detalle(slug, true);
  }

  async crearProducto(actor: UsuarioSesion, dto: ProductoDto) {
    const categoriaId = await this.idCategoria(dto.categoria);
    const slug = await this.db.transaction(async (tx) => {
      const [existe] = await tx.select({ id: productos.id }).from(productos).where(eq(productos.slug, dto.slug));
      if (existe) throw conflicto('SLUG_EN_USO', 'Ya existe un producto con ese slug');
      const [p] = await tx
        .insert(productos)
        .values({
          categoriaId,
          nombre: dto.nombre,
          slug: dto.slug,
          descripcion: dto.descripcion,
          cuidados: dto.cuidados ?? '',
          precio: dto.precio,
          activo: dto.activo ?? true,
          destacado: dto.destacado ?? false,
        })
        .returning();
      if (dto.variantes.length) {
        await tx.insert(variantes).values(dto.variantes.map((v) => ({ productoId: p.id, sku: sku(p.slug, v.talla), talla: v.talla, stock: v.stock, activo: v.activo ?? true })));
      }
      if (dto.imagenes.length) {
        await tx.insert(imagenes).values(dto.imagenes.map((i, orden) => ({ productoId: p.id, url: i.url, alt: i.alt, orden })));
      }
      await tx.insert(auditoria).values({ actorId: actor.id, accion: 'PRODUCTO_CREADO', entidad: 'producto', entidadId: String(p.id), datos: { slug: p.slug, precio: p.precio } });
      return p.slug;
    });
    return this.detalleProducto(slug);
  }

  async actualizarProducto(actor: UsuarioSesion, id: number, dto: ProductoDto) {
    const categoriaId = await this.idCategoria(dto.categoria);
    const slug = await this.db.transaction(async (tx) => {
      const [antes] = await tx.select().from(productos).where(eq(productos.id, id)).for('update');
      if (!antes) throw noEncontrado('El producto');
      const [choque] = await tx.select({ id: productos.id }).from(productos).where(eq(productos.slug, dto.slug));
      if (choque && choque.id !== id) throw conflicto('SLUG_EN_USO', 'Ya existe un producto con ese slug');

      await tx
        .update(productos)
        .set({
          categoriaId,
          nombre: dto.nombre,
          slug: dto.slug,
          descripcion: dto.descripcion,
          cuidados: dto.cuidados ?? '',
          precio: dto.precio,
          activo: dto.activo ?? antes.activo,
          destacado: dto.destacado ?? antes.destacado,
        })
        .where(eq(productos.id, id));

      // Variantes: las existentes se actualizan; las nuevas se crean; las omitidas se desactivan
      // (no se borran porque los pedidos antiguos las referencian).
      const actuales = await tx.select().from(variantes).where(eq(variantes.productoId, id));
      const enviadas = new Set(dto.variantes.filter((v) => v.id).map((v) => v.id));
      for (const v of dto.variantes) {
        if (v.id) {
          if (!actuales.some((a) => a.id === v.id)) throw invalido('VARIANTE_AJENA', 'La variante no pertenece a este producto');
          await tx.update(variantes).set({ talla: v.talla, stock: v.stock, activo: v.activo ?? true }).where(eq(variantes.id, v.id));
        } else {
          await tx.insert(variantes).values({ productoId: id, sku: sku(dto.slug, v.talla), talla: v.talla, stock: v.stock, activo: v.activo ?? true });
        }
      }
      for (const a of actuales) {
        if (!enviadas.has(a.id)) await tx.update(variantes).set({ activo: false }).where(eq(variantes.id, a.id));
      }

      await tx.delete(imagenes).where(eq(imagenes.productoId, id));
      if (dto.imagenes.length) {
        await tx.insert(imagenes).values(dto.imagenes.map((i, orden) => ({ productoId: id, url: i.url, alt: i.alt, orden })));
      }

      const cambios = diferencias(antes, { ...dto, categoriaId });
      await tx.insert(auditoria).values({ actorId: actor.id, accion: 'PRODUCTO_EDITADO', entidad: 'producto', entidadId: String(id), datos: cambios });
      return dto.slug;
    });
    return this.detalleProducto(slug);
  }

  async cambiarActivo(actor: UsuarioSesion, id: number, activo: boolean) {
    const [p] = await this.db.update(productos).set({ activo }).where(eq(productos.id, id)).returning({ slug: productos.slug });
    if (!p) throw noEncontrado('El producto');
    await this.auditar(actor, activo ? 'PRODUCTO_ACTIVADO' : 'PRODUCTO_DESACTIVADO', 'producto', id);
    return this.detalleProducto(p.slug);
  }

  async ajustarStock(actor: UsuarioSesion, varianteId: number, stock: number) {
    const [antes] = await this.db.select().from(variantes).where(eq(variantes.id, varianteId));
    if (!antes) throw noEncontrado('La variante');
    await this.db.update(variantes).set({ stock }).where(eq(variantes.id, varianteId));
    await this.auditar(actor, 'STOCK_AJUSTADO', 'variante', varianteId, { sku: antes.sku, de: antes.stock, a: stock });
    return { id: varianteId, sku: antes.sku, stock };
  }

  // --- Pedidos ---

  async listarPedidos(f: { estado?: EstadoPedido; q?: string; pagina: number }) {
    const c: SQL[] = [];
    if (f.estado) c.push(eq(pedidos.estado, f.estado));
    if (f.q) c.push(or(ilike(pedidos.codigo, limpio(f.q)), ilike(usuarios.email, limpio(f.q)), ilike(usuarios.nombre, limpio(f.q)))!);
    const donde = c.length ? and(...c) : undefined;
    const [filas, [{ total }]] = await Promise.all([
      this.db
        .select({
          codigo: pedidos.codigo,
          estado: pedidos.estado,
          metodoPago: pedidos.metodoPago,
          total: pedidos.total,
          creado: pedidos.creado,
          venceEn: pedidos.venceEn,
          cliente: usuarios.nombre,
          email: usuarios.email,
          ciudad: sql<string>`${pedidos.direccion}->>'ciudad'`,
        })
        .from(pedidos)
        .innerJoin(usuarios, eq(pedidos.usuarioId, usuarios.id))
        .where(donde)
        .orderBy(desc(pedidos.creado))
        .limit(POR_PAGINA)
        .offset((f.pagina - 1) * POR_PAGINA),
      this.db.select({ total: count() }).from(pedidos).innerJoin(usuarios, eq(pedidos.usuarioId, usuarios.id)).where(donde),
    ]);
    return { total, pagina: f.pagina, porPagina: POR_PAGINA, pedidos: filas };
  }

  async detallePedido(codigo: string) {
    const p = await this.pedidos.detalle(codigo);
    const [cliente] = await this.db
      .select({ id: usuarios.id, nombre: usuarios.nombre, email: usuarios.email, telefono: usuarios.telefono })
      .from(usuarios)
      .where(eq(usuarios.id, p.usuarioId));
    return { ...p, cliente };
  }

  async confirmarPago(actor: UsuarioSesion, codigo: string, referencia?: string) {
    await this.pedidos.cambiarEstado(codigo, 'PAGADO', actor.id, referencia ? `Pago confirmado. Ref. ${referencia}` : 'Pago confirmado', { referenciaPago: referencia });
    await this.auditar(actor, 'PAGO_CONFIRMADO', 'pedido', codigo, { referencia });
    return this.detallePedido(codigo);
  }

  async cambiarEstado(actor: UsuarioSesion, codigo: string, dto: CambioEstadoDto) {
    if (dto.estado === 'PAGADO') return this.confirmarPago(actor, codigo);
    await this.pedidos.cambiarEstado(codigo, dto.estado, actor.id, dto.nota, { guia: dto.guia });
    await this.auditar(actor, 'ESTADO_CAMBIADO', 'pedido', codigo, { a: dto.estado, guia: dto.guia });
    return this.detallePedido(codigo);
  }

  // --- Clientes y auditoría ---

  async clientes(q: string | undefined, pagina: number) {
    const donde = and(eq(usuarios.rol, 'CLIENTE'), q ? or(ilike(usuarios.email, limpio(q)), ilike(usuarios.nombre, limpio(q))) : undefined);
    const [filas, [{ total }]] = await Promise.all([
      this.db
        .select({
          id: usuarios.id,
          nombre: usuarios.nombre,
          email: usuarios.email,
          telefono: usuarios.telefono,
          creado: usuarios.creado,
          pedidos: sql<number>`(select count(*)::int from ${pedidos} where ${pedidos.usuarioId} = ${usuarios.id})`,
          gastado: sql<number>`(select coalesce(sum(${pedidos.total}), 0)::int from ${pedidos} where ${pedidos.usuarioId} = ${usuarios.id} and ${pedidos.estado} not in ('CANCELADO', 'PENDIENTE_PAGO'))`,
        })
        .from(usuarios)
        .where(donde)
        .orderBy(desc(usuarios.creado))
        .limit(POR_PAGINA)
        .offset((pagina - 1) * POR_PAGINA),
      this.db.select({ total: count() }).from(usuarios).where(donde),
    ]);
    return { total, pagina, porPagina: POR_PAGINA, clientes: filas };
  }

  async auditoria(pagina: number) {
    const filas = await this.db
      .select({
        id: auditoria.id,
        accion: auditoria.accion,
        entidad: auditoria.entidad,
        entidadId: auditoria.entidadId,
        datos: auditoria.datos,
        creado: auditoria.creado,
        actor: usuarios.email,
      })
      .from(auditoria)
      .innerJoin(usuarios, eq(auditoria.actorId, usuarios.id))
      .orderBy(desc(auditoria.id))
      .limit(50)
      .offset((pagina - 1) * 50);
    return { pagina, registros: filas };
  }

  private async idCategoria(slug: string) {
    const [c] = await this.db.select({ id: categorias.id }).from(categorias).where(eq(categorias.slug, slug));
    if (!c) throw invalido('CATEGORIA_INVALIDA', `La categoría "${slug}" no existe`);
    return c.id;
  }

  private async auditar(actor: UsuarioSesion, accion: string, entidad: string, id: number | string, datos?: Record<string, unknown>) {
    await this.db.insert(auditoria).values({ actorId: actor.id, accion, entidad, entidadId: String(id), datos: datos ?? null });
  }
}

function sku(slug: string, talla: string) {
  const base = slug.toUpperCase().replace(/-/g, '').slice(0, 24);
  const t = talla.toUpperCase().normalize('NFD').replace(/[^A-Z0-9]/g, '');
  return `${base}-${t}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(Math.random() * 36 ** 2).toString(36).toUpperCase()}`;
}

function diferencias(antes: Record<string, unknown>, despues: Record<string, unknown>) {
  const campos = ['nombre', 'slug', 'precio', 'categoriaId', 'activo', 'destacado'];
  const r: Record<string, unknown> = {};
  for (const c of campos) {
    if (despues[c] !== undefined && antes[c] !== despues[c]) r[c] = { de: antes[c], a: despues[c] };
  }
  return r;
}

// ---------- Controlador ----------

@ApiTags('admin')
@Controller('admin')
@Autenticado('ADMIN')
export class ControladorAdmin {
  constructor(private readonly admin: ServicioAdmin) {}

  @Get('resumen')
  resumen() {
    return this.admin.resumen();
  }

  @Get('productos')
  productos(@Query() f: PaginaDto) {
    return this.admin.listarProductos(f.q, f.pagina);
  }

  @Get('productos/:slug')
  producto(@Param('slug') slug: string) {
    return this.admin.detalleProducto(slug);
  }

  @Post('productos')
  crear(@UsuarioActual() u: UsuarioSesion, @Body() dto: ProductoDto) {
    return this.admin.crearProducto(u, dto);
  }

  @Patch('productos/:id')
  actualizar(@UsuarioActual() u: UsuarioSesion, @Param('id', ParseIntPipe) id: number, @Body() dto: ProductoDto) {
    return this.admin.actualizarProducto(u, id, dto);
  }

  @Post('productos/:id/activar')
  @HttpCode(200)
  activar(@UsuarioActual() u: UsuarioSesion, @Param('id', ParseIntPipe) id: number) {
    return this.admin.cambiarActivo(u, id, true);
  }

  @Post('productos/:id/desactivar')
  @HttpCode(200)
  desactivar(@UsuarioActual() u: UsuarioSesion, @Param('id', ParseIntPipe) id: number) {
    return this.admin.cambiarActivo(u, id, false);
  }

  @Patch('variantes/:id/stock')
  stock(@UsuarioActual() u: UsuarioSesion, @Param('id', ParseIntPipe) id: number, @Body() dto: StockDto) {
    return this.admin.ajustarStock(u, id, dto.stock);
  }

  @Get('pedidos')
  pedidos(@Query() f: FiltroPedidosDto) {
    return this.admin.listarPedidos(f);
  }

  @Get('pedidos/:codigo')
  pedido(@Param('codigo') codigo: string) {
    return this.admin.detallePedido(codigo);
  }

  @Post('pedidos/:codigo/confirmar-pago')
  @HttpCode(200)
  confirmarPago(@UsuarioActual() u: UsuarioSesion, @Param('codigo') codigo: string, @Body() dto: ConfirmarPagoDto) {
    return this.admin.confirmarPago(u, codigo, dto.referencia);
  }

  @Post('pedidos/:codigo/estado')
  @HttpCode(200)
  estado(@UsuarioActual() u: UsuarioSesion, @Param('codigo') codigo: string, @Body() dto: CambioEstadoDto) {
    return this.admin.cambiarEstado(u, codigo, dto);
  }

  @Get('clientes')
  clientes(@Query() f: PaginaDto) {
    return this.admin.clientes(f.q, f.pagina);
  }

  @Get('auditoria')
  auditoria(@Query() f: PaginaDto) {
    return this.admin.auditoria(f.pagina);
  }
}

@Module({ imports: [ModuloCatalogo, ModuloPedidos], controllers: [ControladorAdmin], providers: [ServicioAdmin] })
export class ModuloAdmin {}
