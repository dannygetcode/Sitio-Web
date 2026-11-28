'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Aviso, Esqueleto, InsigniaEstado } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { cop, ESTADOS, fechaYHora, METODOS } from '@/lib/formato';
import type { EstadoPedido, Pagina, PedidoFila } from '@/lib/tipos';
import { Titulo } from '../marco';

const FILTROS: (EstadoPedido | '')[] = ['', 'PENDIENTE_PAGO', 'PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO', 'CANCELADO'];

function Lista() {
  const sp = useSearchParams();
  const router = useRouter();
  const ruta = usePathname();
  const estado = sp.get('estado') ?? '';
  const q = sp.get('q') ?? '';
  const pagina = Number(sp.get('pagina') ?? 1);
  const [r, setR] = useState<Pagina<PedidoFila, 'pedidos'> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const p = new URLSearchParams({ pagina: String(pagina), ...(estado && { estado }), ...(q && { q }) });
    api<Pagina<PedidoFila, 'pedidos'>>(`/admin/pedidos?${p}`).then(setR).catch((e) => setError(mensajeDe(e)));
  }, [estado, q, pagina]);

  const ir = (cambios: Record<string, string>) => {
    const p = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(cambios)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    if (!('pagina' in cambios)) p.delete('pagina');
    router.push(`${ruta}?${p}`);
  };
  const paginas = r ? Math.ceil(r.total / r.porPagina) : 0;

  return (
    <>
      <Titulo>Pedidos</Titulo>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTROS.map((f) => (
          <button
            key={f}
            onClick={() => ir({ estado: f })}
            className={`rounded-full border px-3 py-1 text-sm ${f === estado ? 'border-tinta bg-tinta text-white' : 'border-linea bg-papel text-suave hover:text-tinta'}`}
          >
            {f ? ESTADOS[f].texto : 'Todos'}
          </button>
        ))}
        <form
          className="ml-auto"
          onSubmit={(e) => {
            e.preventDefault();
            ir({ q: String(new FormData(e.currentTarget).get('q') ?? '') });
          }}
        >
          <input name="q" defaultValue={q} placeholder="Código, cliente o correo" className="campo w-64" aria-label="Buscar pedidos" />
        </form>
      </div>
      {error && <Aviso>{error}</Aviso>}
      <div className="tarjeta overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr><th>Código</th><th>Cliente</th><th>Ciudad</th><th>Pago</th><th>Estado</th><th className="text-right">Total</th><th className="text-right">Fecha</th></tr>
          </thead>
          <tbody>
            {!r && Array.from({ length: 5 }, (_, i) => (
              <tr key={i}><td colSpan={7}><Esqueleto className="h-5" /></td></tr>
            ))}
            {r?.pedidos.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-suave">No hay pedidos con este filtro.</td></tr>}
            {r?.pedidos.map((p) => (
              <tr key={p.codigo} className="hover:bg-crudo">
                <td><Link href={`/admin/pedidos/${p.codigo}`} className="font-mono hover:underline">{p.codigo}</Link></td>
                <td>
                  <p>{p.cliente}</p>
                  <p className="text-xs text-suave">{p.email}</p>
                </td>
                <td className="text-suave">{p.ciudad}</td>
                <td className="text-suave">{METODOS[p.metodoPago]}</td>
                <td><InsigniaEstado estado={p.estado} /></td>
                <td className="text-right tabular-nums">{cop(p.total)}</td>
                <td className="text-right whitespace-nowrap text-suave">{fechaYHora(p.creado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {paginas > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <button className="btn-secundario py-1.5" disabled={pagina <= 1} onClick={() => ir({ pagina: String(pagina - 1) })}>Anterior</button>
          <span className="text-suave">{pagina} de {paginas}</span>
          <button className="btn-secundario py-1.5" disabled={pagina >= paginas} onClick={() => ir({ pagina: String(pagina + 1) })}>Siguiente</button>
        </div>
      )}
    </>
  );
}

export default function PedidosAdmin() {
  return (
    <Suspense>
      <Lista />
    </Suspense>
  );
}
