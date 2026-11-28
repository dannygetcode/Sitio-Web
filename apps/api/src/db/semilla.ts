import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import type { Db } from './conexion';
import { categorias, imagenes, productos, usuarios, variantes } from './esquema';

const CUIDADOS =
  'Lavar a mano con agua fría y jabón suave. No retorcer: presionar para escurrir. Secar a la sombra, extendido sobre una superficie plana. No usar secadora ni plancha.';

type Semilla = {
  slug: string;
  nombre: string;
  categoria: 'conjuntos' | 'guantes' | 'chalecos' | 'regalos';
  precio: number;
  descripcion: string;
  fotos: number;
  tallas: Record<string, number>;
  destacado?: boolean;
};

const CONJUNTO = (color: string, extra = '') =>
  `Conjunto de gorro, cuello y guantes en lana color ${color}, tejido a mano punto por punto. Suave, abrigado y pensado para los días fríos. Incluye bolso de tela para guardarlo.${extra}`;

export const PRODUCTOS: Semilla[] = [
  { slug: 'conjunto-de-lana-rojo', nombre: 'Conjunto de lana rojo', categoria: 'conjuntos', precio: 75900, descripcion: CONJUNTO('rojo'), fotos: 4, tallas: { Única: 6 }, destacado: true },
  { slug: 'conjunto-de-lana-negro', nombre: 'Conjunto de lana negro', categoria: 'conjuntos', precio: 75900, descripcion: CONJUNTO('negro'), fotos: 4, tallas: { Única: 5 }, destacado: true },
  { slug: 'conjunto-de-lana-verde', nombre: 'Conjunto de lana verde', categoria: 'conjuntos', precio: 75900, descripcion: CONJUNTO('verde'), fotos: 4, tallas: { Única: 4 } },
  { slug: 'conjunto-de-lana-blanco', nombre: 'Conjunto de lana blanco', categoria: 'conjuntos', precio: 75900, descripcion: CONJUNTO('blanco'), fotos: 3, tallas: { Única: 3 } },
  { slug: 'conjunto-de-lana-rosa', nombre: 'Conjunto de lana rosa', categoria: 'conjuntos', precio: 95900, descripcion: CONJUNTO('rosa', ' Edición con lana de mayor grosor.'), fotos: 3, tallas: { Única: 2 }, destacado: true },
  { slug: 'conjunto-morado-con-obsequio', nombre: 'Conjunto morado con obsequio', categoria: 'regalos', precio: 95900, descripcion: CONJUNTO('morado', ' Llega empacado para regalo, con unos guantes adicionales de obsequio.'), fotos: 4, tallas: { Única: 3 } },
  { slug: 'guantes-de-lana-rosa', nombre: 'Guantes de lana rosa', categoria: 'guantes', precio: 25900, descripcion: 'Guantes tipo mitón tejidos a mano en lana rosa. Puño largo que no deja pasar el frío.', fotos: 4, tallas: { Única: 10 } },
  { slug: 'guantes-de-lana-blanco', nombre: 'Guantes de lana blanco', categoria: 'guantes', precio: 25900, descripcion: 'Guantes tipo mitón tejidos a mano en lana blanca. Combinan con cualquier abrigo.', fotos: 3, tallas: { Única: 8 } },
  { slug: 'guantes-de-lana-rojo', nombre: 'Guantes de lana rojo', categoria: 'guantes', precio: 25900, descripcion: 'Guantes tipo mitón tejidos a mano en lana roja. Puño largo y tejido grueso.', fotos: 1, tallas: { Única: 0 } },
  { slug: 'chaleco-de-lana', nombre: 'Chaleco de lana', categoria: 'chalecos', precio: 35900, descripcion: 'Chaleco tejido a mano, cálido y liviano para usar sobre una camisa o blusa.', fotos: 3, tallas: { S: 3, M: 4, L: 2 } },
];

const CATEGORIAS = [
  { slug: 'conjuntos', nombre: 'Conjuntos', orden: 1 },
  { slug: 'guantes', nombre: 'Guantes', orden: 2 },
  { slug: 'chalecos', nombre: 'Chalecos', orden: 3 },
  { slug: 'regalos', nombre: 'Para regalar', orden: 4 },
];

/** Carga el catálogo si la base está vacía. Idempotente. */
export async function sembrar(db: Db, admin: { email: string; password: string } | null): Promise<void> {
  const existentes = await db.select({ id: categorias.id }).from(categorias).limit(1);
  if (existentes.length === 0) {
    await db.transaction(async (tx) => {
      const cats = await tx.insert(categorias).values(CATEGORIAS).returning();
      const idCategoria = Object.fromEntries(cats.map((c) => [c.slug, c.id]));
      for (const p of PRODUCTOS) {
        const [producto] = await tx
          .insert(productos)
          .values({
            categoriaId: idCategoria[p.categoria],
            nombre: p.nombre,
            slug: p.slug,
            descripcion: p.descripcion,
            cuidados: CUIDADOS,
            precio: p.precio,
            destacado: p.destacado ?? false,
          })
          .returning();
        await tx.insert(variantes).values(
          Object.entries(p.tallas).map(([talla, stock]) => ({
            productoId: producto.id,
            sku: `${p.slug}-${talla}`.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-'),
            talla,
            stock,
          })),
        );
        await tx.insert(imagenes).values(
          Array.from({ length: p.fotos }, (_, i) => ({
            productoId: producto.id,
            url: `/productos/${p.slug}-${i + 1}.webp`,
            alt: `${p.nombre}, foto ${i + 1}`,
            orden: i,
          })),
        );
      }
    });
  }

  if (admin) {
    const [ya] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, admin.email));
    if (!ya) {
      await db.insert(usuarios).values({
        email: admin.email.toLowerCase(),
        nombre: 'Administración',
        hash: await bcrypt.hash(admin.password, 12),
        rol: 'ADMIN',
      });
    }
  }
}
