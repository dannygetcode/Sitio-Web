import 'server-only';
import type { Pagina, Producto, ProductoResumen } from './tipos';

// Desde el servidor de Next se llama a la API directamente, sin pasar por el rewrite.
const API = process.env.API_INTERNA ?? 'http://localhost:4000';

async function obtener<T>(ruta: string): Promise<T | null> {
  // Sin caché: el stock y los precios deben estar al día en cada visita.
  const r = await fetch(`${API}/api${ruta}`, { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`La API respondió ${r.status} en ${ruta}`);
  return r.json() as Promise<T>;
}

export type FiltroCatalogo = { categoria?: string; q?: string; pagina?: number; porPagina?: number };

export async function listarProductos(filtro: FiltroCatalogo = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(filtro)) if (v !== undefined && v !== '') p.set(k, String(v));
  return (await obtener<Pagina<ProductoResumen, 'productos'>>(`/catalogo/productos?${p}`))!;
}

export const producto = (slug: string) => obtener<Producto>(`/catalogo/productos/${encodeURIComponent(slug)}`);

export async function categorias() {
  return (await obtener<{ slug: string; nombre: string }[]>('/catalogo/categorias')) ?? [];
}
