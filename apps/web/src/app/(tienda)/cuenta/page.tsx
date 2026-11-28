'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSesion } from '@/componentes/proveedores';
import { Aviso, Esqueleto, InsigniaEstado } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { cop, fecha, METODOS } from '@/lib/formato';
import type { PedidoFila } from '@/lib/tipos';

export default function Cuenta() {
  const { usuario, salir } = useSesion();
  const router = useRouter();
  const [pedidos, setPedidos] = useState<PedidoFila[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<PedidoFila[]>('/pedidos')
      .then(setPedidos)
      .catch((e) => setError(mensajeDe(e)));
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Hola{usuario ? `, ${usuario.nombre.split(' ')[0]}` : ''}</h1>
          <p className="mt-1 text-sm text-suave">{usuario?.email}</p>
        </div>
        <button
          className="btn-secundario"
          onClick={async () => {
            await salir();
            router.push('/');
            router.refresh();
          }}
        >
          Cerrar sesión
        </button>
      </div>

      <h2 className="mt-10 font-medium">Tus pedidos</h2>
      {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
      {!pedidos && !error && <div className="mt-4 space-y-2"><Esqueleto className="h-16" /><Esqueleto className="h-16" /></div>}
      {pedidos?.length === 0 && (
        <div className="tarjeta mt-4 p-6 text-sm text-suave">
          Aún no tienes pedidos. <Link href="/catalogo" className="text-tinta underline">Mira el catálogo</Link>.
        </div>
      )}
      {pedidos && pedidos.length > 0 && (
        <ul className="tarjeta mt-4 divide-y divide-linea">
          {pedidos.map((p) => (
            <li key={p.codigo}>
              <Link href={`/cuenta/pedidos/${p.codigo}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4 hover:bg-crudo">
                <span className="font-mono text-sm">{p.codigo}</span>
                <span className="text-sm text-suave">{fecha(p.creado)}</span>
                <span className="text-sm text-suave">{METODOS[p.metodoPago]}</span>
                <span className="ml-auto flex items-center gap-4">
                  <InsigniaEstado estado={p.estado} />
                  <span className="w-24 text-right text-sm font-medium">{cop(p.total)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
