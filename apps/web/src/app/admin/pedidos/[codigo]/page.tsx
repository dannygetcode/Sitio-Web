'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Articulos, Envio, Historial, Progreso } from '@/componentes/detalle-pedido';
import { Aviso, Esqueleto, InsigniaEstado } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { cop, fechaYHora } from '@/lib/formato';
import type { EstadoPedido, Pedido } from '@/lib/tipos';

const SIGUIENTE: Partial<Record<EstadoPedido, { a: EstadoPedido; texto: string }>> = {
  PAGADO: { a: 'EN_PREPARACION', texto: 'Pasar a preparación' },
  EN_PREPARACION: { a: 'ENVIADO', texto: 'Marcar como enviado' },
  ENVIADO: { a: 'ENTREGADO', texto: 'Marcar como entregado' },
};

function Detalle() {
  const { codigo } = useParams<{ codigo: string }>();
  const [p, setP] = useState<Pedido | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [referencia, setReferencia] = useState('');
  const [guia, setGuia] = useState('');
  const [nota, setNota] = useState('');

  const cargar = useCallback(() => {
    api<Pedido>(`/admin/pedidos/${encodeURIComponent(codigo)}`).then(setP).catch((e) => setError(mensajeDe(e)));
  }, [codigo]);
  useEffect(cargar, [cargar]);

  async function accion(ruta: string, cuerpo: object, confirmacion?: string) {
    if (confirmacion && !confirm(confirmacion)) return;
    setOcupado(true);
    setError(null);
    try {
      setP(await api<Pedido>(`/admin/pedidos/${encodeURIComponent(codigo)}/${ruta}`, { method: 'POST', json: cuerpo }));
      setNota('');
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  if (!p) return error ? <Aviso>{error}</Aviso> : <Esqueleto className="h-64" />;
  const sig = SIGUIENTE[p.estado];
  const cancelable = ['PENDIENTE_PAGO', 'PAGADO', 'EN_PREPARACION'].includes(p.estado);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl">{p.codigo}</h1>
        <InsigniaEstado estado={p.estado} />
        <span className="text-sm text-suave">{fechaYHora(p.creado)}</span>
      </div>
      <div className="mt-6"><Progreso pedido={p} /></div>
      {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Articulos pedido={p} />
          <section>
            <h2 className="mb-3 font-medium">Historial</h2>
            <Historial pedido={p} />
          </section>
        </div>

        <div className="space-y-4">
          <section className="tarjeta space-y-3 p-5">
            <h2 className="font-medium">Acciones</h2>
            {p.estado === 'PENDIENTE_PAGO' && (
              <>
                <p className="text-sm text-suave">
                  Verifica que llegó una transferencia por <strong className="text-tinta">{cop(p.total)}</strong> con el código {p.codigo}.
                  {p.venceEn && <> Vence el {fechaYHora(p.venceEn)}</>}
                </p>
                <input className="campo" placeholder="Número de la transferencia (opcional)" value={referencia} onChange={(e) => setReferencia(e.target.value)} maxLength={80} />
                <button
                  className="btn-primario w-full"
                  disabled={ocupado}
                  onClick={() => accion('confirmar-pago', referencia.trim() ? { referencia: referencia.trim() } : {}, `¿Confirmas que recibiste ${cop(p.total)}?`)}
                >
                  Confirmar pago
                </button>
              </>
            )}
            {sig && (
              <>
                {sig.a === 'ENVIADO' && (
                  <input className="campo" placeholder="Número de guía" value={guia} onChange={(e) => setGuia(e.target.value)} maxLength={60} />
                )}
                <button
                  className="btn-primario w-full"
                  disabled={ocupado || (sig.a === 'ENVIADO' && !guia.trim())}
                  onClick={() => accion('estado', { estado: sig.a, ...(sig.a === 'ENVIADO' && { guia: guia.trim() }) })}
                >
                  {sig.texto}
                </button>
              </>
            )}
            {cancelable && (
              <div className="space-y-2 border-t border-linea pt-3">
                <input className="campo" placeholder="Motivo de la cancelación" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} />
                <button
                  className="btn-secundario w-full text-granate"
                  disabled={ocupado}
                  onClick={() => accion('estado', { estado: 'CANCELADO', ...(nota.trim() && { nota: nota.trim() }) }, 'El pedido se cancela y el stock vuelve al inventario. ¿Continuar?')}
                >
                  Cancelar pedido
                </button>
              </div>
            )}
            {!sig && !cancelable && p.estado !== 'PENDIENTE_PAGO' && <p className="text-sm text-suave">Este pedido ya está cerrado.</p>}
          </section>

          {p.cliente && (
            <section className="tarjeta p-5 text-sm">
              <h2 className="font-medium">Cliente</h2>
              <p className="mt-2">{p.cliente.nombre}</p>
              <p className="text-suave">{p.cliente.email}</p>
              {p.cliente.telefono && <p className="text-suave">{p.cliente.telefono}</p>}
            </section>
          )}
          <Envio pedido={p} />
        </div>
      </div>
    </>
  );
}

export default function PedidoAdmin() {
  return (
    <>
      <Link href="/admin/pedidos" className="text-sm text-suave hover:text-tinta">← Pedidos</Link>
      <div className="mt-4">
        <Suspense>
          <Detalle />
        </Suspense>
      </div>
    </>
  );
}
