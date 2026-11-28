'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCarrito } from '@/componentes/proveedores';
import { Aviso, Esqueleto } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { cop } from '@/lib/formato';
import type { Cotizacion } from '@/lib/tipos';

export default function Carrito() {
  const { lineas, cambiar, quitar } = useCarrito();
  const [cot, setCot] = useState<Cotizacion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clave = JSON.stringify(lineas.map((l) => [l.varianteId, l.cantidad]));

  // Cada cambio se cotiza en la API: precio y stock reales, nunca los guardados en el navegador.
  useEffect(() => {
    if (lineas.length === 0) return;
    let vigente = true;
    api<Cotizacion>('/carrito/cotizar', { method: 'POST', json: { lineas: lineas.map(({ varianteId, cantidad }) => ({ varianteId, cantidad })) } })
      .then((c) => vigente && (setCot(c), setError(null)))
      .catch((e) => vigente && setError(mensajeDe(e)));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  if (lineas.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-display text-3xl">Tu carrito está vacío</h1>
        <p className="mt-3 text-suave">Mira lo que hay en el taller esta semana.</p>
        <Link href="/catalogo" className="btn-primario mt-8">Ver el catálogo</Link>
      </div>
    );
  }

  const problemas = cot?.lineas.filter((l) => !l.disponible) ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-display text-3xl">Carrito</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <ul className="divide-y divide-linea border-y border-linea">
          {lineas.map((l) => {
            const c = cot?.lineas.find((x) => x.varianteId === l.varianteId);
            const precio = c?.precio ?? l.precio;
            return (
              <li key={l.varianteId} className="flex gap-4 py-5">
                <Link href={`/producto/${l.slug}`} className="relative h-28 w-22 shrink-0 overflow-hidden rounded-md bg-linea/40">
                  {l.imagen && <Image src={l.imagen} alt="" fill sizes="88px" className="object-cover" />}
                </Link>
                <div className="flex flex-1 flex-col">
                  <div className="flex justify-between gap-4">
                    <div>
                      <Link href={`/producto/${l.slug}`} className="font-medium hover:underline">{l.nombre}</Link>
                      {l.talla !== 'Única' && <p className="text-sm text-suave">Talla {l.talla}</p>}
                    </div>
                    <p className="font-medium whitespace-nowrap">{cop(precio * l.cantidad)}</p>
                  </div>
                  {c && !c.disponible && (
                    <p className="mt-2 text-sm text-granate">
                      {c.motivo === 'NO_DISPONIBLE' ? 'Este producto ya no está disponible.' : `Solo quedan ${c.stock}. Ajusta la cantidad.`}
                    </p>
                  )}
                  <div className="mt-auto flex items-center gap-3 pt-3">
                    <label className="sr-only" htmlFor={`cant-${l.varianteId}`}>Cantidad</label>
                    <select
                      id={`cant-${l.varianteId}`}
                      className="campo w-18 py-1.5"
                      value={l.cantidad}
                      onChange={(e) => cambiar(l.varianteId, Number(e.target.value))}
                    >
                      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                    <button className="text-sm text-suave underline hover:text-tinta" onClick={() => quitar(l.varianteId)}>
                      Quitar
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="tarjeta h-fit p-5">
          <h2 className="font-medium">Resumen</h2>
          {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}
          {!cot ? (
            <div className="mt-4 space-y-3"><Esqueleto className="h-4" /><Esqueleto className="h-4" /><Esqueleto className="h-6" /></div>
          ) : (
            <>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-suave">Subtotal</dt><dd>{cop(cot.subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-suave">Envío</dt><dd>{cot.envio === 0 ? 'Gratis' : cop(cot.envio)}</dd></div>
                <div className="flex justify-between border-t border-linea pt-3 text-base font-medium"><dt>Total</dt><dd>{cop(cot.total)}</dd></div>
              </dl>
              {cot.faltaParaEnvioGratis > 0 && (
                <p className="mt-4 text-sm text-musgo">Te faltan {cop(cot.faltaParaEnvioGratis)} para el envío gratis.</p>
              )}
              {problemas.length > 0 ? (
                <p className="mt-5 text-sm text-granate">Corrige los productos marcados para continuar.</p>
              ) : (
                <Link href="/checkout" className="btn-primario mt-5 w-full">Continuar con la compra</Link>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
