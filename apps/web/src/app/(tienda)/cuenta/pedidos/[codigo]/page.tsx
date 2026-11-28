'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Articulos, Envio, Historial, Progreso } from '@/componentes/detalle-pedido';
import { Aviso, Esqueleto, InsigniaEstado } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { fecha, fechaYHora } from '@/lib/formato';
import type { Pedido } from '@/lib/tipos';

function Detalle() {
  const { codigo } = useParams<{ codigo: string }>();
  const nuevo = useSearchParams().get('nuevo') === '1';
  const [p, setP] = useState<Pedido | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);

  const cargar = useCallback(() => {
    api<Pedido>(`/pedidos/${encodeURIComponent(codigo)}`)
      .then(setP)
      .catch((e) => setError(mensajeDe(e)));
  }, [codigo]);
  useEffect(cargar, [cargar]);

  async function cancelar() {
    if (!confirm('¿Cancelar este pedido? Los productos vuelven a quedar disponibles.')) return;
    setCancelando(true);
    try {
      setP(await api<Pedido>(`/pedidos/${encodeURIComponent(codigo)}/cancelar`, { method: 'POST' }));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCancelando(false);
    }
  }

  if (error && !p) return <Aviso>{error}</Aviso>;
  if (!p) return <div className="space-y-3"><Esqueleto className="h-10 w-1/2" /><Esqueleto className="h-40" /></div>;

  return (
    <>
      {nuevo && (
        <div className="mb-6">
          <Aviso tipo="ok">¡Gracias! Recibimos tu pedido {p.codigo}.</Aviso>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">Pedido <span className="font-mono text-2xl">{p.codigo}</span></h1>
        <InsigniaEstado estado={p.estado} />
      </div>
      <p className="mt-1 text-sm text-suave">Hecho el {fecha(p.creado)}</p>

      <div className="mt-8"><Progreso pedido={p} /></div>

      {p.instrucciones && p.estado === 'PENDIENTE_PAGO' && (
        <section className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm">
          <h2 className="font-medium text-amber-900">{p.instrucciones.titulo}</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-amber-900">
            {p.instrucciones.pasos.map((x) => <li key={x}>{x}</li>)}
          </ol>
          {p.instrucciones.cuenta && <p className="mt-3 text-amber-900">{p.instrucciones.cuenta}</p>}
          {p.venceEn && <p className="mt-3 font-medium text-amber-900">Plazo para pagar: {fechaYHora(p.venceEn)}</p>}
        </section>
      )}

      {error && <div className="mt-6"><Aviso>{error}</Aviso></div>}

      <div className="mt-8 grid gap-6 md:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Articulos pedido={p} />
          <section>
            <h2 className="mb-3 font-medium">Historial</h2>
            <Historial pedido={p} />
          </section>
        </div>
        <div className="space-y-4">
          <Envio pedido={p} />
          {p.estado === 'PENDIENTE_PAGO' && (
            <button className="btn-secundario w-full" onClick={cancelar} disabled={cancelando}>
              {cancelando ? 'Cancelando…' : 'Cancelar pedido'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

export default function PaginaPedido() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/cuenta" className="text-sm text-suave hover:text-tinta">← Mis pedidos</Link>
      <div className="mt-4">
        <Suspense>
          <Detalle />
        </Suspense>
      </div>
    </div>
  );
}
