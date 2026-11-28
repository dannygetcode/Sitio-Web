'use client';

import { useEffect, useState } from 'react';
import { Aviso, Esqueleto } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import { fechaYHora } from '@/lib/formato';
import { Titulo } from '../marco';

type Registro = { id: number; accion: string; entidad: string; entidadId: string; datos: Record<string, unknown> | null; creado: string; actor: string };

const ACCIONES: Record<string, string> = {
  PRODUCTO_CREADO: 'Creó producto',
  PRODUCTO_EDITADO: 'Editó producto',
  PRODUCTO_ACTIVADO: 'Publicó producto',
  PRODUCTO_DESACTIVADO: 'Ocultó producto',
  STOCK_AJUSTADO: 'Ajustó stock',
  PAGO_CONFIRMADO: 'Confirmó pago',
  ESTADO_CAMBIADO: 'Cambió estado',
};

export default function Auditoria() {
  const [pagina, setPagina] = useState(1);
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ registros: Registro[] }>(`/admin/auditoria?pagina=${pagina}`).then((r) => setRegistros(r.registros)).catch((e) => setError(mensajeDe(e)));
  }, [pagina]);

  return (
    <>
      <Titulo>Auditoría</Titulo>
      <p className="-mt-4 mb-6 text-sm text-suave">Cada cambio hecho desde el panel queda registrado con quién lo hizo y qué cambió.</p>
      {error && <Aviso>{error}</Aviso>}
      <div className="tarjeta overflow-x-auto">
        <table className="tabla">
          <thead><tr><th>Fecha</th><th>Quién</th><th>Acción</th><th>Sobre</th><th>Detalle</th></tr></thead>
          <tbody>
            {!registros && <tr><td colSpan={5}><Esqueleto className="h-10" /></td></tr>}
            {registros?.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-suave">Sin registros.</td></tr>}
            {registros?.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-suave">{fechaYHora(r.creado)}</td>
                <td>{r.actor}</td>
                <td>{ACCIONES[r.accion] ?? r.accion}</td>
                <td className="font-mono text-xs">{r.entidad} {r.entidadId}</td>
                <td className="max-w-sm font-mono text-xs break-all text-suave">{r.datos && Object.keys(r.datos).length ? JSON.stringify(r.datos) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-secundario py-1.5" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Más recientes</button>
        <button className="btn-secundario py-1.5" disabled={(registros?.length ?? 0) < 50} onClick={() => setPagina(pagina + 1)}>Anteriores</button>
      </div>
    </>
  );
}
