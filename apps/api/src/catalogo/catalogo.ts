import { Controller, Get, Inject, Injectable, Module, Param, Query } from '@nestjs/common';
import { ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { and, asc, count, desc, eq, ilike, inArray, type SQL } from 'drizzle-orm';
import { DB } from '../config';
import type { Db } from '../db/conexion';
import { categorias, imagenes, productos, variantes } from '../db/esquema';
import { noEncontrado } from '../dominio/errores';

export class FiltroCatalogoDto {
  @ApiPropertyOptional({ example: 'conjuntos' }) @IsOptional() @IsString() @MaxLength(80)
  categoria?: string;
  @ApiPropertyOptional({ example: 'rojo' }) @IsOptional() @IsString() @MaxLength(80)
  q?: string;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  pagina = 1;
  @ApiPropertyOptional({ default: 12 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(48)
  porPagina = 12;
}

@Injectable()
export class ServicioCatalogo {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listar(f: FiltroCatalogoDto, incluirInactivos = false) {
    const condiciones: SQL[] = [];
    if (!incluirInactivos) condiciones.push(eq(productos.activo, true));
    if (f.categoria) condiciones.push(eq(categorias.slug, f.categoria));
    if (f.q) condiciones.push(ilike(productos.nombre, `%${f.q.replace(/[%_\\]/g, '')}%`));
    const donde = condiciones.length ? and(...condiciones) : undefined;

    const filas = await this.db
      .select({ producto: productos, categoria: categorias.slug })
      .from(productos)
      .innerJoin(categorias, eq(productos.categoriaId, categorias.id))
      .where(donde)
      .orderBy(desc(productos.destacado), asc(productos.nombre))
      .limit(f.porPagina)
      .offset((f.pagina - 1) * f.porPagina);
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(productos)
      .innerJoin(categorias, eq(productos.categoriaId, categorias.id))
      .where(donde);

    const ids = filas.map((f) => f.producto.id);
    const [vars, imgs] = ids.length
      ? await Promise.all([
          this.db.select().from(variantes).where(inArray(variantes.productoId, ids)),
          this.db.select().from(imagenes).where(inArray(imagenes.productoId, ids)).orderBy(asc(imagenes.orden)),
        ])
      : [[], []];

    return {
      total,
      pagina: f.pagina,
      porPagina: f.porPagina,
      productos: filas.map(({ producto: p, categoria }) => {
        const propias = vars.filter((v) => v.productoId === p.id && v.activo);
        const portada = imgs.find((i) => i.productoId === p.id);
        return {
          id: p.id,
          slug: p.slug,
          nombre: p.nombre,
          precio: p.precio,
          categoria,
          destacado: p.destacado,
          activo: p.activo,
          imagen: portada ? { url: portada.url, alt: portada.alt } : null,
          stock: propias.reduce((s, v) => s + v.stock, 0),
        };
      }),
    };
  }

  async detalle(slug: string, incluirInactivos = false) {
    const [fila] = await this.db
      .select({ producto: productos, categoria: categorias })
      .from(productos)
      .innerJoin(categorias, eq(productos.categoriaId, categorias.id))
      .where(and(eq(productos.slug, slug), incluirInactivos ? undefined : eq(productos.activo, true)));
    if (!fila) throw noEncontrado('El producto');
    const p = fila.producto;
    const [vars, imgs] = await Promise.all([
      this.db.select().from(variantes).where(eq(variantes.productoId, p.id)).orderBy(asc(variantes.id)),
      this.db.select().from(imagenes).where(eq(imagenes.productoId, p.id)).orderBy(asc(imagenes.orden)),
    ]);
    return {
      id: p.id,
      slug: p.slug,
      nombre: p.nombre,
      descripcion: p.descripcion,
      cuidados: p.cuidados,
      precio: p.precio,
      activo: p.activo,
      destacado: p.destacado,
      categoria: { slug: fila.categoria.slug, nombre: fila.categoria.nombre },
      imagenes: imgs.map((i) => ({ url: i.url, alt: i.alt })),
      variantes: vars
        .filter((v) => incluirInactivos || v.activo)
        .map((v) => ({ id: v.id, sku: v.sku, talla: v.talla, stock: v.stock, activo: v.activo })),
    };
  }

  categorias() {
    return this.db.select({ slug: categorias.slug, nombre: categorias.nombre }).from(categorias).orderBy(asc(categorias.orden));
  }
}

@ApiTags('catálogo')
@Controller('catalogo')
export class ControladorCatalogo {
  constructor(private readonly catalogo: ServicioCatalogo) {}

  @Get('productos')
  listar(@Query() filtro: FiltroCatalogoDto) {
    return this.catalogo.listar(filtro);
  }

  @Get('productos/:slug')
  detalle(@Param('slug') slug: string) {
    return this.catalogo.detalle(slug);
  }

  @Get('categorias')
  categorias() {
    return this.catalogo.categorias();
  }
}

@Module({ controllers: [ControladorCatalogo], providers: [ServicioCatalogo], exports: [ServicioCatalogo] })
export class ModuloCatalogo {}
