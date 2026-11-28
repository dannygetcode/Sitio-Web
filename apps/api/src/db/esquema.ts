import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

export const rol = pgEnum('rol', ['CLIENTE', 'ADMIN']);
export const estadoPedido = pgEnum('estado_pedido', [
  'PENDIENTE_PAGO',
  'PAGADO',
  'EN_PREPARACION',
  'ENVIADO',
  'ENTREGADO',
  'CANCELADO',
]);
export const metodoPago = pgEnum('metodo_pago', ['NEQUI', 'DAVIPLATA', 'BANCOLOMBIA', 'CONTRA_ENTREGA']);
export const estadoPago = pgEnum('estado_pago', ['PENDIENTE', 'APROBADO', 'RECHAZADO']);

const creado = () => timestamp('creado', { withTimezone: true }).notNull().defaultNow();

export const usuarios = pgTable('usuarios', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 160 }).notNull().unique(),
  nombre: varchar('nombre', { length: 120 }).notNull(),
  telefono: varchar('telefono', { length: 20 }),
  hash: text('hash').notNull(),
  rol: rol('rol').notNull().default('CLIENTE'),
  versionToken: integer('version_token').notNull().default(1),
  creado: creado(),
});

export const categorias = pgTable('categorias', {
  id: serial('id').primaryKey(),
  nombre: varchar('nombre', { length: 80 }).notNull(),
  slug: varchar('slug', { length: 80 }).notNull().unique(),
  orden: integer('orden').notNull().default(0),
});

export const productos = pgTable(
  'productos',
  {
    id: serial('id').primaryKey(),
    categoriaId: integer('categoria_id')
      .notNull()
      .references(() => categorias.id),
    nombre: varchar('nombre', { length: 140 }).notNull(),
    slug: varchar('slug', { length: 140 }).notNull().unique(),
    descripcion: text('descripcion').notNull(),
    cuidados: text('cuidados').notNull().default(''),
    precio: integer('precio').notNull(),
    activo: boolean('activo').notNull().default(true),
    destacado: boolean('destacado').notNull().default(false),
    creado: creado(),
  },
  (t) => [check('precio_positivo', sql`${t.precio} > 0`), index('productos_categoria').on(t.categoriaId)],
);

export const variantes = pgTable(
  'variantes',
  {
    id: serial('id').primaryKey(),
    productoId: integer('producto_id')
      .notNull()
      .references(() => productos.id, { onDelete: 'cascade' }),
    sku: varchar('sku', { length: 60 }).notNull().unique(),
    talla: varchar('talla', { length: 20 }).notNull().default('Única'),
    stock: integer('stock').notNull().default(0),
    activo: boolean('activo').notNull().default(true),
  },
  (t) => [check('stock_no_negativo', sql`${t.stock} >= 0`), index('variantes_producto').on(t.productoId)],
);

export const imagenes = pgTable('imagenes', {
  id: serial('id').primaryKey(),
  productoId: integer('producto_id')
    .notNull()
    .references(() => productos.id, { onDelete: 'cascade' }),
  url: varchar('url', { length: 300 }).notNull(),
  alt: varchar('alt', { length: 200 }).notNull(),
  orden: integer('orden').notNull().default(0),
});

export type Direccion = {
  nombre: string;
  telefono: string;
  departamento: string;
  ciudad: string;
  direccion: string;
  indicaciones?: string;
};

export const pedidos = pgTable(
  'pedidos',
  {
    id: serial('id').primaryKey(),
    codigo: varchar('codigo', { length: 20 }).notNull().unique(),
    usuarioId: integer('usuario_id')
      .notNull()
      .references(() => usuarios.id),
    estado: estadoPedido('estado').notNull(),
    metodoPago: metodoPago('metodo_pago').notNull(),
    subtotal: integer('subtotal').notNull(),
    envio: integer('envio').notNull(),
    total: integer('total').notNull(),
    direccion: jsonb('direccion').$type<Direccion>().notNull(),
    guia: varchar('guia', { length: 60 }),
    idempotencia: varchar('idempotencia', { length: 80 }).notNull(),
    venceEn: timestamp('vence_en', { withTimezone: true }),
    creado: creado(),
    actualizado: timestamp('actualizado', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('pedidos_idempotencia').on(t.usuarioId, t.idempotencia),
    index('pedidos_estado').on(t.estado),
    index('pedidos_usuario').on(t.usuarioId),
  ],
);

export const itemsPedido = pgTable(
  'items_pedido',
  {
    id: serial('id').primaryKey(),
    pedidoId: integer('pedido_id')
      .notNull()
      .references(() => pedidos.id, { onDelete: 'cascade' }),
    varianteId: integer('variante_id')
      .notNull()
      .references(() => variantes.id),
    nombre: varchar('nombre', { length: 140 }).notNull(),
    talla: varchar('talla', { length: 20 }).notNull(),
    precioUnitario: integer('precio_unitario').notNull(),
    cantidad: integer('cantidad').notNull(),
  },
  (t) => [check('cantidad_positiva', sql`${t.cantidad} > 0`), index('items_pedido_pedido').on(t.pedidoId)],
);

export const pagos = pgTable('pagos', {
  id: serial('id').primaryKey(),
  pedidoId: integer('pedido_id')
    .notNull()
    .references(() => pedidos.id, { onDelete: 'cascade' }),
  metodo: metodoPago('metodo').notNull(),
  estado: estadoPago('estado').notNull().default('PENDIENTE'),
  monto: integer('monto').notNull(),
  referencia: varchar('referencia', { length: 80 }),
  confirmadoPor: integer('confirmado_por').references(() => usuarios.id),
  creado: creado(),
});

export const eventosPedido = pgTable('eventos_pedido', {
  id: serial('id').primaryKey(),
  pedidoId: integer('pedido_id')
    .notNull()
    .references(() => pedidos.id, { onDelete: 'cascade' }),
  de: estadoPedido('de'),
  a: estadoPedido('a').notNull(),
  actorId: integer('actor_id').references(() => usuarios.id),
  nota: varchar('nota', { length: 300 }),
  creado: creado(),
});

export const auditoria = pgTable(
  'auditoria',
  {
    id: serial('id').primaryKey(),
    actorId: integer('actor_id')
      .notNull()
      .references(() => usuarios.id),
    accion: varchar('accion', { length: 60 }).notNull(),
    entidad: varchar('entidad', { length: 40 }).notNull(),
    entidadId: varchar('entidad_id', { length: 40 }).notNull(),
    datos: jsonb('datos').$type<Record<string, unknown>>(),
    creado: creado(),
  },
  (t) => [index('auditoria_creado').on(t.creado)],
);
