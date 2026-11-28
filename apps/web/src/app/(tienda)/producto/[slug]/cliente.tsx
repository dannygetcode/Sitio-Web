'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { useCarrito } from '@/componentes/proveedores';
import type { Variante } from '@/lib/tipos';

export function Galeria({ imagenes }: { imagenes: { url: string; alt: string }[] }) {
  const [actual, setActual] = useState(0);
  if (imagenes.length === 0) return <div className="aspect-[4/5] rounded-xl bg-linea/50" />;
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row">
      {imagenes.length > 1 && (
        <div className="flex gap-2 sm:flex-col" role="tablist" aria-label="Fotos">
          {imagenes.map((img, i) => (
            <button
              key={img.url}
              role="tab"
              aria-selected={i === actual}
              aria-label={`Foto ${i + 1}`}
              onClick={() => setActual(i)}
              className={`relative h-20 w-16 overflow-hidden rounded-md border-2 ${i === actual ? 'border-tinta' : 'border-transparent opacity-70 hover:opacity-100'}`}
            >
              <Image src={img.url} alt="" fill sizes="64px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="relative aspect-[4/5] flex-1 overflow-hidden rounded-xl bg-linea/40">
        <Image src={imagenes[actual].url} alt={imagenes[actual].alt} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
      </div>
    </div>
  );
}

type Props = { producto: { slug: string; nombre: string; precio: number; imagen: string | null; variantes: Variante[] } };

export function Compra({ producto }: Props) {
  const { agregar, lineas } = useCarrito();
  const disponibles = producto.variantes.filter((v) => v.stock > 0);
  const [varianteId, setVarianteId] = useState<number | undefined>(disponibles.length === 1 ? disponibles[0].id : undefined);
  const [cantidad, setCantidad] = useState(1);
  const [agregado, setAgregado] = useState(false);
  const v = producto.variantes.find((x) => x.id === varianteId);
  const enCarrito = lineas.find((l) => l.varianteId === varianteId)?.cantidad ?? 0;
  const maximo = Math.min(10, (v?.stock ?? 0) - enCarrito);
  const unaSolaTalla = producto.variantes.length === 1;

  if (disponibles.length === 0) {
    return (
      <div className="mt-8 rounded-lg border border-linea bg-papel p-4 text-sm">
        <p className="font-medium">Agotado por ahora</p>
        <p className="mt-1 text-suave">Estamos tejiendo más. Vuelve en unas semanas o escríbenos para apartar uno.</p>
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-5">
      {!unaSolaTalla && (
        <fieldset>
          <legend className="etiqueta">Talla</legend>
          <div className="flex flex-wrap gap-2">
            {producto.variantes.map((x) => (
              <button
                key={x.id}
                type="button"
                disabled={x.stock === 0}
                onClick={() => {
                  setVarianteId(x.id);
                  setCantidad(1);
                  setAgregado(false);
                }}
                aria-pressed={x.id === varianteId}
                className={`min-w-12 rounded-md border px-3 py-2 text-sm ${x.id === varianteId ? 'border-tinta bg-tinta text-white' : 'border-linea bg-papel hover:border-tinta'} disabled:cursor-not-allowed disabled:line-through disabled:opacity-40`}
              >
                {x.talla}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {v && v.stock <= 3 && <p className="text-sm text-granate">Quedan {v.stock} {v.stock === 1 ? 'unidad' : 'unidades'}.</p>}

      <div className="flex gap-3">
        <label className="sr-only" htmlFor="cantidad">Cantidad</label>
        <select
          id="cantidad"
          className="campo w-20"
          value={cantidad}
          onChange={(e) => setCantidad(Number(e.target.value))}
          disabled={!v || maximo < 1}
        >
          {Array.from({ length: Math.max(1, maximo) }, (_, i) => i + 1).map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <button
          className="btn-primario flex-1"
          disabled={!v || maximo < 1}
          onClick={() => {
            if (!v) return;
            agregar({ varianteId: v.id, cantidad, slug: producto.slug, nombre: producto.nombre, talla: v.talla, precio: producto.precio, imagen: producto.imagen });
            setAgregado(true);
            setCantidad(1);
          }}
        >
          {!v ? 'Elige una talla' : maximo < 1 ? 'Ya tienes todas las disponibles' : 'Agregar al carrito'}
        </button>
      </div>

      {agregado && (
        <p className="text-sm" role="status">
          Agregado. <Link href="/carrito" className="font-medium underline">Ir al carrito</Link>
        </p>
      )}
    </div>
  );
}
