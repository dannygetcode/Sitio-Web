import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnModuleDestroy,
  type OnModuleInit,
  Param,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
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
import { and, asc, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { Autenticado, UsuarioActual, type UsuarioSesion } from '../comun/seguridad';
import { CONFIG, type Config, DB } from '../config';
import type { Db } from '../db/conexion';
import { type Direccion, eventosPedido, imagenes, itemsPedido, pagos, pedidos, productos, variantes } from '../db/esquema';
import { conflicto, ErrorDominio, invalido, noEncontrado } from '../dominio/errores';
import {
  cancelablePorCliente,
  devuelveStock,
  type EstadoPedido,
  estadoInicial,
  exigirTransicion,
  type MetodoPago,
} from '../dominio/estados';
import { calcularTotales, generarCodigo, type Linea, LIMITES, normalizarLineas } from '../dominio/totales';
import { instruccionesPara } from '../pagos/pagos';

// ---------- DTOs ----------

export class LineaDto {
  @ApiProperty() @IsInt() @Min(1) varianteId: number;
  @ApiProperty({ minimum: 1, maximum: LIMITES.unidadesPorVariante })
  @IsInt()
  @Min(1)
  @Max(LIMITES.unidadesPorVariante)
  cantidad: number;
}

export class CotizarDto {
  @ApiProperty({ type: [LineaDto] })
  @ValidateNested({ each: true })
  @Type(() => LineaDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(LIMITES.lineasPorPedido)
  lineas: LineaDto[];
}

export class DireccionDto implements Direccion {
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(120) nombre: string;
  @ApiProperty() @Matches(/^\+?[0-9 ]{7,15}$/, { message: 'Teléfono inválido' }) telefono: string;
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(60) departamento: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(60) ciudad: string;
  @ApiProperty() @IsString() @MinLength(5) @MaxLength(160) direccion: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) indicaciones?: string;
}

const METODOS: MetodoPago[] = ['NEQUI', 'DAVIPLATA', 'BANCOLOMBIA', 'CONTRA_ENTREGA'];

export class CrearPedidoDto extends CotizarDto {
  @ApiProperty({ enum: METODOS }) @IsIn(METODOS) metodoPago: MetodoPago;
  @ApiProperty({ type: DireccionDto }) @ValidateNested() @Type(() => DireccionDto) direccion: DireccionDto;
}

// ---------- Servicio ----------

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

@Injectable()
export class ServicioPedidos implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Pedidos');
  private temporizador?: NodeJS.Timeout;
  private ultimaRevision = 0;

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  onModuleInit() {
    // RN-05: revisa cada 10 minutos los pedidos por transferencia que vencieron.
    if (process.env.NODE_ENV !== 'test') {
      this.temporizador = setInterval(() => this.revisarVencidos(), 10 * 60_000);
      this.revisarVencidos();
    }
  }

  /**
   * En plataformas que apagan el contenedor sin tráfico el intervalo no corre, así que también se
   * revisa antes de comprar y al abrir el panel. Como mucho una vez por minuto.
   */
  revisarVencidos() {
    if (Date.now() - this.ultimaRevision < 60_000) return Promise.resolve();
    this.ultimaRevision = Date.now();
    return this.vencerPendientes()
      .then(() => undefined)
      .catch((e) => this.log.error(e));
  }

  onModuleDestroy() {
    clearInterval(this.temporizador);
  }

  /** Precios, stock y envío actuales para un carrito. Nunca confía en precios del navegador. */
  async cotizar(lineasEntrada: Linea[]) {
    const lineas = normalizarLineas(lineasEntrada);
    const filas = await this.cargarVariantes(this.db, lineas.map((l) => l.varianteId));
    const detalle = lineas.map((l) => {
      const f = filas.get(l.varianteId);
      if (!f) return { varianteId: l.varianteId, cantidad: l.cantidad, disponible: false, motivo: 'NO_DISPONIBLE' as const };
      const disponible = f.stock >= l.cantidad;
      return {
        varianteId: l.varianteId,
        cantidad: l.cantidad,
        slug: f.slug,
        nombre: f.nombre,
        talla: f.talla,
        imagen: f.imagen,
        precio: f.precio,
        stock: f.stock,
        disponible,
        ...(disponible ? {} : { motivo: 'STOCK_INSUFICIENTE' as const }),
      };
    });
    const validas = detalle.filter((d) => d.disponible) as Array<{ precio: number; cantidad: number }>;
    return { lineas: detalle, ...calcularTotales(validas, this.config.envio) };
  }

  async crear(usuario: UsuarioSesion, dto: CrearPedidoDto, clave: string | undefined) {
    if (!clave || !/^[\w-]{8,80}$/.test(clave)) {
      throw invalido('IDEMPOTENCIA_REQUERIDA', 'Falta la cabecera Idempotency-Key (8 a 80 caracteres)');
    }
    const previo = await this.buscarPorClave(usuario.id, clave);
    if (previo) return this.detalle(previo.codigo, usuario.id);
    await this.revisarVencidos();

    const lineas = normalizarLineas(dto.lineas);
    let codigo: string;
    try {
      codigo = await this.db.transaction(async (tx) => {
        const filas = await this.cargarVariantes(tx, lineas.map((l) => l.varianteId));
        const faltantes = lineas.filter((l) => !filas.has(l.varianteId));
        if (faltantes.length) throw invalido('PRODUCTO_NO_DISPONIBLE', 'Algún producto ya no está disponible', faltantes);

        // ADR 0003: descuento condicional. Si otra compra se llevó la última unidad, no actualiza ninguna fila.
        const sinStock = [];
        for (const l of lineas) {
          const r = await tx
            .update(variantes)
            .set({ stock: sql`${variantes.stock} - ${l.cantidad}` })
            .where(and(eq(variantes.id, l.varianteId), gte(variantes.stock, l.cantidad)))
            .returning({ id: variantes.id });
          if (r.length === 0) sinStock.push({ varianteId: l.varianteId, disponible: filas.get(l.varianteId)!.stock });
        }
        if (sinStock.length) {
          throw conflicto('STOCK_INSUFICIENTE', 'No hay unidades suficientes de algún producto', sinStock);
        }

        const totales = calcularTotales(
          lineas.map((l) => ({ precio: filas.get(l.varianteId)!.precio, cantidad: l.cantidad })),
          this.config.envio,
        );
        const estado = estadoInicial(dto.metodoPago);
        const [pedido] = await tx
          .insert(pedidos)
          .values({
            codigo: generarCodigo(),
            usuarioId: usuario.id,
            estado,
            metodoPago: dto.metodoPago,
            subtotal: totales.subtotal,
            envio: totales.envio,
            total: totales.total,
            direccion: { ...dto.direccion },
            idempotencia: clave,
            venceEn: estado === 'PENDIENTE_PAGO' ? new Date(Date.now() + this.config.horasVencimiento * 3_600_000) : null,
          })
          .returning();
        await tx.insert(itemsPedido).values(
          lineas.map((l) => {
            const f = filas.get(l.varianteId)!;
            return { pedidoId: pedido.id, varianteId: l.varianteId, nombre: f.nombre, talla: f.talla, precioUnitario: f.precio, cantidad: l.cantidad };
          }),
        );
        await tx.insert(pagos).values({ pedidoId: pedido.id, metodo: dto.metodoPago, monto: totales.total });
        await tx.insert(eventosPedido).values({ pedidoId: pedido.id, a: estado, actorId: usuario.id, nota: 'Pedido creado' });
        return pedido.codigo;
      });
    } catch (e) {
      // Dos peticiones simultáneas con la misma clave: la segunda choca con el índice único.
      const repetido = await this.buscarPorClave(usuario.id, clave);
      if (repetido) return this.detalle(repetido.codigo, usuario.id);
      throw e;
    }
    return this.detalle(codigo, usuario.id);
  }

  listarDe(usuarioId: number) {
    return this.db
      .select({ codigo: pedidos.codigo, estado: pedidos.estado, total: pedidos.total, metodoPago: pedidos.metodoPago, creado: pedidos.creado })
      .from(pedidos)
      .where(eq(pedidos.usuarioId, usuarioId))
      .orderBy(desc(pedidos.creado));
  }

  /** Detalle completo. Si se pasa usuarioId, solo devuelve pedidos de ese usuario. */
  async detalle(codigo: string, usuarioId?: number) {
    const [p] = await this.db
      .select()
      .from(pedidos)
      .where(and(eq(pedidos.codigo, codigo), usuarioId === undefined ? undefined : eq(pedidos.usuarioId, usuarioId)));
    if (!p) throw noEncontrado('El pedido');
    const [items, eventos, intentos] = await Promise.all([
      this.db.select().from(itemsPedido).where(eq(itemsPedido.pedidoId, p.id)).orderBy(asc(itemsPedido.id)),
      this.db.select().from(eventosPedido).where(eq(eventosPedido.pedidoId, p.id)).orderBy(asc(eventosPedido.id)),
      this.db.select().from(pagos).where(eq(pagos.pedidoId, p.id)).orderBy(asc(pagos.id)),
    ]);
    return {
      codigo: p.codigo,
      estado: p.estado,
      metodoPago: p.metodoPago,
      subtotal: p.subtotal,
      envio: p.envio,
      total: p.total,
      direccion: p.direccion,
      guia: p.guia,
      venceEn: p.venceEn,
      creado: p.creado,
      usuarioId: p.usuarioId,
      items: items.map((i) => ({ varianteId: i.varianteId, nombre: i.nombre, talla: i.talla, precioUnitario: i.precioUnitario, cantidad: i.cantidad })),
      eventos: eventos.map((e) => ({ de: e.de, a: e.a, nota: e.nota, creado: e.creado })),
      pagos: intentos.map((x) => ({ metodo: x.metodo, estado: x.estado, monto: x.monto, referencia: x.referencia, creado: x.creado })),
      instrucciones: p.estado === 'PENDIENTE_PAGO' || p.metodoPago === 'CONTRA_ENTREGA' ? instruccionesPara(p.metodoPago, p) : null,
    };
  }

  async cancelarPropio(usuario: UsuarioSesion, codigo: string) {
    const p = await this.detalle(codigo, usuario.id);
    if (!cancelablePorCliente(p.estado)) {
      throw conflicto('NO_CANCELABLE', 'Solo puedes cancelar pedidos pendientes de pago. Escríbenos para ayudarte.');
    }
    await this.cambiarEstado(codigo, 'CANCELADO', usuario.id, 'Cancelado por el cliente');
    return this.detalle(codigo, usuario.id);
  }

  /**
   * Único punto donde cambia el estado de un pedido: valida la transición, devuelve stock
   * si corresponde y deja el evento. Bloquea la fila para evitar cambios simultáneos.
   */
  async cambiarEstado(codigo: string, a: EstadoPedido, actorId: number | null, nota?: string, extra?: { guia?: string; referenciaPago?: string }) {
    await this.db.transaction(async (tx) => {
      const filas = await tx.select().from(pedidos).where(eq(pedidos.codigo, codigo)).for('update');
      const p = filas[0];
      if (!p) throw noEncontrado('El pedido');
      exigirTransicion(p.estado, a);
      if (a === 'ENVIADO' && !extra?.guia) throw invalido('GUIA_REQUERIDA', 'Indica el número de guía del envío');

      if (devuelveStock(p.estado, a)) {
        const items = await tx.select().from(itemsPedido).where(eq(itemsPedido.pedidoId, p.id));
        for (const i of items) {
          await tx.update(variantes).set({ stock: sql`${variantes.stock} + ${i.cantidad}` }).where(eq(variantes.id, i.varianteId));
        }
      }
      if (a === 'PAGADO') {
        await tx
          .update(pagos)
          .set({ estado: 'APROBADO', referencia: extra?.referenciaPago ?? null, confirmadoPor: actorId })
          .where(and(eq(pagos.pedidoId, p.id), eq(pagos.estado, 'PENDIENTE')));
      }
      if (a === 'CANCELADO') {
        await tx.update(pagos).set({ estado: 'RECHAZADO' }).where(and(eq(pagos.pedidoId, p.id), eq(pagos.estado, 'PENDIENTE')));
      }
      await tx
        .update(pedidos)
        .set({ estado: a, guia: extra?.guia ?? p.guia, venceEn: a === 'PENDIENTE_PAGO' ? p.venceEn : null, actualizado: new Date() })
        .where(eq(pedidos.id, p.id));
      await tx.insert(eventosPedido).values({ pedidoId: p.id, de: p.estado, a, actorId, nota: nota ?? null });
    });
  }

  /** RN-05: cancela los pedidos por transferencia que superaron el plazo de pago. */
  async vencerPendientes(ahora = new Date()) {
    const vencidos = await this.db
      .select({ codigo: pedidos.codigo })
      .from(pedidos)
      .where(and(eq(pedidos.estado, 'PENDIENTE_PAGO'), lt(pedidos.venceEn, ahora)));
    for (const { codigo } of vencidos) {
      try {
        await this.cambiarEstado(codigo, 'CANCELADO', null, 'Venció el plazo de pago');
      } catch (e) {
        if (!(e instanceof ErrorDominio)) throw e; // ya cambió de estado: no es un error
      }
    }
    if (vencidos.length) this.log.log(`Pedidos vencidos cancelados: ${vencidos.length}`);
    return vencidos.length;
  }

  private async buscarPorClave(usuarioId: number, clave: string) {
    const [p] = await this.db
      .select({ codigo: pedidos.codigo })
      .from(pedidos)
      .where(and(eq(pedidos.usuarioId, usuarioId), eq(pedidos.idempotencia, clave)));
    return p;
  }

  private async cargarVariantes(db: Db | Tx, ids: number[]) {
    const filas = await db
      .select({
        id: variantes.id,
        talla: variantes.talla,
        stock: variantes.stock,
        nombre: productos.nombre,
        slug: productos.slug,
        precio: productos.precio,
        productoId: productos.id,
      })
      .from(variantes)
      .innerJoin(productos, eq(variantes.productoId, productos.id))
      .where(and(inArray(variantes.id, ids), eq(variantes.activo, true), eq(productos.activo, true)));
    const portadas = filas.length
      ? await db
          .select({ productoId: imagenes.productoId, url: imagenes.url })
          .from(imagenes)
          .where(and(inArray(imagenes.productoId, filas.map((f) => f.productoId)), eq(imagenes.orden, 0)))
      : [];
    return new Map(filas.map((f) => [f.id, { ...f, imagen: portadas.find((i) => i.productoId === f.productoId)?.url ?? null }]));
  }
}

// ---------- Controladores ----------

@ApiTags('carrito')
@Controller('carrito')
export class ControladorCarrito {
  constructor(private readonly pedidos: ServicioPedidos) {}

  @Post('cotizar')
  @HttpCode(200)
  cotizar(@Body() dto: CotizarDto) {
    return this.pedidos.cotizar(dto.lineas);
  }
}

@ApiTags('pedidos')
@Controller('pedidos')
@Autenticado()
export class ControladorPedidos {
  constructor(private readonly pedidos: ServicioPedidos) {}

  @Post()
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Identificador único del intento de compra' })
  crear(@UsuarioActual() u: UsuarioSesion, @Body() dto: CrearPedidoDto, @Headers('idempotency-key') clave?: string) {
    return this.pedidos.crear(u, dto, clave);
  }

  @Get()
  listar(@UsuarioActual() u: UsuarioSesion) {
    return this.pedidos.listarDe(u.id);
  }

  @Get(':codigo')
  detalle(@UsuarioActual() u: UsuarioSesion, @Param('codigo') codigo: string) {
    return this.pedidos.detalle(codigo, u.id);
  }

  @Post(':codigo/cancelar')
  @HttpCode(200)
  cancelar(@UsuarioActual() u: UsuarioSesion, @Param('codigo') codigo: string) {
    return this.pedidos.cancelarPropio(u, codigo);
  }
}

@Module({ controllers: [ControladorCarrito, ControladorPedidos], providers: [ServicioPedidos], exports: [ServicioPedidos] })
export class ModuloPedidos {}
