'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Aviso } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import type { Producto } from '@/lib/tipos';

const CATEGORIAS = [
  ['conjuntos', 'Conjuntos'],
  ['guantes', 'Guantes'],
  ['chalecos', 'Chalecos'],
  ['regalos', 'Para regalar'],
];

type VarianteForm = { id?: number; talla: string; stock: number; activo: boolean };

const aSlug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function FormularioProducto({ producto }: { producto?: Producto }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(producto?.nombre ?? '');
  const [slug, setSlug] = useState(producto?.slug ?? '');
  const [slugManual, setSlugManual] = useState(Boolean(producto));
  const [variantes, setVariantes] = useState<VarianteForm[]>(
    producto?.variantes.map((v) => ({ id: v.id, talla: v.talla, stock: v.stock, activo: v.activo })) ?? [{ talla: 'Única', stock: 0, activo: true }],
  );
  const [imagenes, setImagenes] = useState(producto?.imagenes.map((i) => i.url).join('\n') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const urls = imagenes.split('\n').map((x) => x.trim()).filter(Boolean);
    const cuerpo = {
      nombre: nombre.trim(),
      slug,
      descripcion: String(d.get('descripcion')).trim(),
      cuidados: String(d.get('cuidados')).trim(),
      precio: Number(d.get('precio')),
      categoria: String(d.get('categoria')),
      activo: d.get('activo') === 'on',
      destacado: d.get('destacado') === 'on',
      // Las variantes inactivas se omiten: la API las desactiva y conserva para el historial.
      variantes: variantes.filter((v) => v.activo).map((v) => ({ ...(v.id && { id: v.id }), talla: v.talla.trim(), stock: v.stock })),
      imagenes: urls.map((url, i) => ({ url, alt: `${nombre.trim()}, foto ${i + 1}` })),
    };
    setEnviando(true);
    setError(null);
    setGuardado(false);
    try {
      const p = producto
        ? await api<Producto>(`/admin/productos/${producto.id}`, { method: 'PATCH', json: cuerpo })
        : await api<Producto>('/admin/productos', { method: 'POST', json: cuerpo });
      setGuardado(true);
      if (!producto || p.slug !== producto.slug) router.replace(`/admin/productos/${p.slug}`);
      else router.refresh();
    } catch (err) {
      setError(mensajeDe(err));
    } finally {
      setEnviando(false);
    }
  }

  const urls = imagenes.split('\n').map((x) => x.trim()).filter((x) => x.startsWith('/productos/') || x.startsWith('https://'));

  return (
    <form onSubmit={guardar} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <section className="tarjeta space-y-4 p-5">
          <div>
            <label className="etiqueta" htmlFor="nombre">Nombre</label>
            <input
              id="nombre"
              required
              minLength={3}
              maxLength={140}
              className="campo"
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                if (!slugManual) setSlug(aSlug(e.target.value));
              }}
            />
          </div>
          <div>
            <label className="etiqueta" htmlFor="slug">Dirección web</label>
            <div className="flex items-center gap-1 text-sm text-suave">
              /producto/
              <input
                id="slug"
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                className="campo"
                value={slug}
                onChange={(e) => {
                  setSlugManual(true);
                  setSlug(e.target.value);
                }}
              />
            </div>
          </div>
          <div>
            <label className="etiqueta" htmlFor="descripcion">Descripción</label>
            <textarea id="descripcion" name="descripcion" required minLength={10} maxLength={4000} rows={5} className="campo" defaultValue={producto?.descripcion} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="cuidados">Cuidados</label>
            <textarea id="cuidados" name="cuidados" maxLength={2000} rows={3} className="campo" defaultValue={producto?.cuidados} />
          </div>
        </section>

        <section className="tarjeta p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Tallas y stock</h2>
            <button type="button" className="text-sm underline" onClick={() => setVariantes([...variantes, { talla: '', stock: 0, activo: true }])}>
              Agregar talla
            </button>
          </div>
          <table className="tabla mt-3">
            <thead><tr><th>Talla</th><th>Stock</th><th></th></tr></thead>
            <tbody>
              {variantes.map((v, i) =>
                v.activo ? (
                  <tr key={v.id ?? `n${i}`}>
                    <td>
                      <input
                        aria-label="Talla"
                        required
                        maxLength={20}
                        className="campo w-32"
                        value={v.talla}
                        onChange={(e) => setVariantes(variantes.map((x, j) => (j === i ? { ...x, talla: e.target.value } : x)))}
                      />
                    </td>
                    <td>
                      <input
                        aria-label="Stock"
                        type="number"
                        min={0}
                        max={100000}
                        required
                        className="campo w-24"
                        value={v.stock}
                        onChange={(e) => setVariantes(variantes.map((x, j) => (j === i ? { ...x, stock: Number(e.target.value) } : x)))}
                      />
                    </td>
                    <td className="text-right">
                      <button type="button" className="text-sm text-suave underline" onClick={() => setVariantes(variantes.map((x, j) => (j === i ? { ...x, activo: false } : x)))}>
                        Quitar
                      </button>
                    </td>
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-suave">Las tallas que quites dejan de venderse, pero se conservan en los pedidos anteriores.</p>
        </section>

        <section className="tarjeta p-5">
          <h2 className="font-medium">Fotos</h2>
          <p className="mt-1 text-xs text-suave">Una dirección por línea: una ruta /productos/… o una URL https. La primera es la portada.</p>
          <textarea className="campo mt-3 font-mono text-xs" rows={4} value={imagenes} onChange={(e) => setImagenes(e.target.value)} />
          {urls.length > 0 && (
            <div className="mt-3 flex gap-2">
              {urls.map((u) => (
                <div key={u} className="relative h-20 w-16 overflow-hidden rounded bg-linea/50">
                  {u.startsWith('/') && <Image src={u} alt="" fill sizes="64px" className="object-cover" />}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        <section className="tarjeta space-y-4 p-5">
          <div>
            <label className="etiqueta" htmlFor="precio">Precio (COP)</label>
            <input id="precio" name="precio" type="number" required min={1000} step={100} className="campo" defaultValue={producto?.precio} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="categoria">Categoría</label>
            <select id="categoria" name="categoria" className="campo" defaultValue={producto?.categoria.slug ?? 'conjuntos'}>
              {CATEGORIAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="activo" defaultChecked={producto?.activo ?? true} className="accent-granate" /> Visible en la tienda
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="destacado" defaultChecked={producto?.destacado ?? false} className="accent-granate" /> Destacado en el inicio
          </label>
        </section>
        {error && <Aviso>{error}</Aviso>}
        {guardado && <Aviso tipo="ok">Cambios guardados.</Aviso>}
        <button className="btn-primario w-full" disabled={enviando}>{enviando ? 'Guardando…' : producto ? 'Guardar cambios' : 'Crear producto'}</button>
      </aside>
    </form>
  );
}
