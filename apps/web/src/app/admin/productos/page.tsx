'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Aviso, Esqueleto } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { cop } from '@/lib/formato';
import type { Pagina, ProductoResumen } from '@/lib/tipos';
import { Titulo } from '../marco';

export default function ProductosAdmin() {
  const [r, setR] = useState<Pagina<ProductoResumen, 'productos'> | null>(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback((busqueda: string) => {
    api<Pagina<ProductoResumen, 'productos'>>(`/admin/productos${busqueda ? `?q=${encodeURIComponent(busqueda)}` : ''}`)
      .then(setR)
      .catch((e) => setError(mensajeDe(e)));
  }, []);
  useEffect(() => cargar(''), [cargar]);

  async function alternar(p: ProductoResumen) {
    try {
      await api(`/admin/productos/${p.id}/${p.activo ? 'desactivar' : 'activar'}`, { method: 'POST' });
      cargar(q);
    } catch (e) {
      setError(mensajeDe(e));
    }
  }

  return (
    <>
      <Titulo accion={<Link href="/admin/productos/nuevo" className="btn-primario">Nuevo producto</Link>}>Productos</Titulo>
      <form
        className="mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          cargar(q);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre" className="campo w-72" aria-label="Buscar productos" />
      </form>
      {error && <div className="mb-4"><Aviso>{error}</Aviso></div>}
      <div className="tarjeta overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr><th className="w-14"></th><th>Producto</th><th>Categoría</th><th className="text-right">Precio</th><th className="text-right">Stock</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {!r && Array.from({ length: 5 }, (_, i) => <tr key={i}><td colSpan={7}><Esqueleto className="h-10" /></td></tr>)}
            {r?.productos.map((p) => (
              <tr key={p.id} className={p.activo ? '' : 'opacity-60'}>
                <td>
                  <div className="relative h-12 w-10 overflow-hidden rounded bg-linea/50">
                    {p.imagen && <Image src={p.imagen.url} alt="" fill sizes="40px" className="object-cover" />}
                  </div>
                </td>
                <td>
                  <Link href={`/admin/productos/${p.slug}`} className="font-medium hover:underline">{p.nombre}</Link>
                  {p.destacado && <span className="ml-2 text-xs text-suave">Destacado</span>}
                </td>
                <td className="text-suave capitalize">{p.categoria}</td>
                <td className="text-right tabular-nums">{cop(p.precio)}</td>
                <td className={`text-right tabular-nums ${p.stock === 0 ? 'font-medium text-granate' : ''}`}>{p.stock}</td>
                <td>{p.activo ? <span className="text-musgo">Visible</span> : <span className="text-suave">Oculto</span>}</td>
                <td className="text-right">
                  <button className="text-sm text-suave underline hover:text-tinta" onClick={() => alternar(p)}>
                    {p.activo ? 'Ocultar' : 'Publicar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
