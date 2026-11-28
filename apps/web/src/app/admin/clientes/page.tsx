'use client';

import { useCallback, useEffect, useState } from 'react';
import { Aviso, Esqueleto } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { cop, fecha } from '@/lib/formato';
import type { Pagina } from '@/lib/tipos';
import { Titulo } from '../marco';

type Cliente = { id: number; nombre: string; email: string; telefono: string | null; creado: string; pedidos: number; gastado: number };

export default function Clientes() {
  const [r, setR] = useState<Pagina<Cliente, 'clientes'> | null>(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const cargar = useCallback((b: string) => {
    api<Pagina<Cliente, 'clientes'>>(`/admin/clientes${b ? `?q=${encodeURIComponent(b)}` : ''}`).then(setR).catch((e) => setError(mensajeDe(e)));
  }, []);
  useEffect(() => cargar(''), [cargar]);

  return (
    <>
      <Titulo>Clientes</Titulo>
      <form className="mb-4" onSubmit={(e) => (e.preventDefault(), cargar(q))}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o correo" className="campo w-72" aria-label="Buscar clientes" />
      </form>
      {error && <Aviso>{error}</Aviso>}
      <div className="tarjeta overflow-x-auto">
        <table className="tabla">
          <thead><tr><th>Cliente</th><th>Celular</th><th className="text-right">Pedidos</th><th className="text-right">Compras pagadas</th><th className="text-right">Desde</th></tr></thead>
          <tbody>
            {!r && <tr><td colSpan={5}><Esqueleto className="h-10" /></td></tr>}
            {r?.clientes.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-suave">Sin resultados.</td></tr>}
            {r?.clientes.map((c) => (
              <tr key={c.id}>
                <td><p>{c.nombre}</p><p className="text-xs text-suave">{c.email}</p></td>
                <td className="text-suave">{c.telefono ?? '—'}</td>
                <td className="text-right tabular-nums">{c.pedidos}</td>
                <td className="text-right tabular-nums">{cop(c.gastado)}</td>
                <td className="text-right text-suave">{fecha(c.creado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
