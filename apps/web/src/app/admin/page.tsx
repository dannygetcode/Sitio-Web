'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Aviso, Esqueleto, InsigniaEstado } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { cop, fechaYHora } from '@/lib/formato';
import type { EstadoPedido, PedidoFila } from '@/lib/tipos';
import { Titulo } from './marco';

type Resumen = {
  ventas30Dias: { total: number; pedidos: number };
  porConfirmarPago: number;
  porDespachar: number;
  estados: Record<EstadoPedido, number>;
  bajoStock: { sku: string; talla: string; stock: number; producto: string; slug: string }[];
  recientes: PedidoFila[];
  clientes: number;
};

export default function PanelResumen() {
  const [r, setR] = useState<Resumen | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Resumen>('/admin/resumen').then(setR).catch((e) => setError(mensajeDe(e)));
  }, []);

  if (error) return <Aviso>{error}</Aviso>;
  if (!r) return <div className="grid gap-4 sm:grid-cols-4">{[1, 2, 3, 4].map((i) => <Esqueleto key={i} className="h-24" />)}</div>;

  const cifras = [
    { t: 'Ventas, últimos 30 días', v: cop(r.ventas30Dias.total), d: `${r.ventas30Dias.pedidos} pedidos pagados` },
    { t: 'Pagos por confirmar', v: r.porConfirmarPago, d: 'Transferencias pendientes', href: '/admin/pedidos?estado=PENDIENTE_PAGO', alerta: r.porConfirmarPago > 0 },
    { t: 'Por despachar', v: r.porDespachar, d: 'Pagados o en preparación', href: '/admin/pedidos?estado=EN_PREPARACION', alerta: r.porDespachar > 0 },
    { t: 'Clientes', v: r.clientes, d: 'Cuentas registradas', href: '/admin/clientes' },
  ];

  return (
    <>
      <Titulo>Resumen</Titulo>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cifras.map((c) => {
          const cuerpo = (
            <>
              <p className="text-xs text-suave">{c.t}</p>
              <p className={`mt-2 text-2xl font-medium tabular-nums ${c.alerta ? 'text-granate' : ''}`}>{c.v}</p>
              <p className="mt-1 text-xs text-suave">{c.d}</p>
            </>
          );
          return c.href ? (
            <Link key={c.t} href={c.href} className="tarjeta p-4 hover:border-tinta">{cuerpo}</Link>
          ) : (
            <div key={c.t} className="tarjeta p-4">{cuerpo}</div>
          );
        })}
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <section className="tarjeta">
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="font-medium">Pedidos recientes</h2>
            <Link href="/admin/pedidos" className="text-sm text-suave hover:text-tinta">Ver todos</Link>
          </div>
          {r.recientes.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-suave">Todavía no hay pedidos.</p>
          ) : (
            <table className="tabla">
              <tbody>
                {r.recientes.map((p) => (
                  <tr key={p.codigo}>
                    <td><Link href={`/admin/pedidos/${p.codigo}`} className="font-mono hover:underline">{p.codigo}</Link></td>
                    <td className="text-suave">{p.cliente}</td>
                    <td><InsigniaEstado estado={p.estado} /></td>
                    <td className="text-right tabular-nums">{cop(p.total)}</td>
                    <td className="text-right text-suave">{fechaYHora(p.creado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="tarjeta">
          <h2 className="px-4 py-3 font-medium">Stock bajo</h2>
          {r.bajoStock.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-suave">Todo con más de 3 unidades.</p>
          ) : (
            <ul className="divide-y divide-linea text-sm">
              {r.bajoStock.map((v) => (
                <li key={v.sku} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <Link href={`/admin/productos/${v.slug}`} className="hover:underline">
                    {v.producto}
                    {v.talla !== 'Única' && <span className="text-suave"> · {v.talla}</span>}
                  </Link>
                  <span className={`tabular-nums ${v.stock === 0 ? 'font-medium text-granate' : 'text-suave'}`}>{v.stock === 0 ? 'Agotado' : `${v.stock} u.`}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
