import { cop, ESTADOS, fechaYHora, METODOS } from '@/lib/formato';
import type { EstadoPedido, Pedido } from '@/lib/tipos';
import { InsigniaEstado } from './ui';

const RECORRIDO: EstadoPedido[] = ['PENDIENTE_PAGO', 'PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO'];

/** Barra de progreso del pedido. Contra entrega no pasa por los dos primeros estados. */
export function Progreso({ pedido }: { pedido: Pedido }) {
  if (pedido.estado === 'CANCELADO') return null;
  const pasos = pedido.metodoPago === 'CONTRA_ENTREGA' ? RECORRIDO.slice(2) : RECORRIDO;
  const actual = pasos.indexOf(pedido.estado);
  return (
    <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${pasos.length}, minmax(0, 1fr))` }}>
      {pasos.map((e, i) => (
        <li key={e} className="text-xs">
          <div className={`h-1.5 rounded-full ${i <= actual ? 'bg-musgo' : 'bg-linea'}`} />
          <p className={`mt-2 ${i === actual ? 'font-medium text-tinta' : 'text-suave'}`}>{ESTADOS[e].texto}</p>
        </li>
      ))}
    </ol>
  );
}

export function Articulos({ pedido }: { pedido: Pedido }) {
  return (
    <div className="tarjeta">
      <ul className="divide-y divide-linea">
        {pedido.items.map((i) => (
          <li key={i.varianteId} className="flex justify-between gap-4 px-5 py-3 text-sm">
            <span>
              {i.cantidad} × {i.nombre}
              {i.talla !== 'Única' && <span className="text-suave"> · Talla {i.talla}</span>}
            </span>
            <span className="whitespace-nowrap">{cop(i.precioUnitario * i.cantidad)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1.5 border-t border-linea px-5 py-4 text-sm">
        <div className="flex justify-between"><dt className="text-suave">Subtotal</dt><dd>{cop(pedido.subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-suave">Envío</dt><dd>{pedido.envio === 0 ? 'Gratis' : cop(pedido.envio)}</dd></div>
        <div className="flex justify-between pt-1 font-medium"><dt>Total</dt><dd>{cop(pedido.total)}</dd></div>
      </dl>
    </div>
  );
}

export function Envio({ pedido }: { pedido: Pedido }) {
  const d = pedido.direccion;
  return (
    <div className="tarjeta p-5 text-sm">
      <h3 className="font-medium">Envío</h3>
      <p className="mt-2">{d.nombre} · {d.telefono}</p>
      <p className="text-suave">{d.direccion}</p>
      <p className="text-suave">{d.ciudad}, {d.departamento}</p>
      {d.indicaciones && <p className="mt-1 text-suave">{d.indicaciones}</p>}
      {pedido.guia && (
        <p className="mt-3">
          Guía de envío: <span className="font-mono font-medium">{pedido.guia}</span>
        </p>
      )}
      <h3 className="mt-5 font-medium">Pago</h3>
      <p className="mt-2 text-suave">{METODOS[pedido.metodoPago]}</p>
      {pedido.pagos.at(-1)?.referencia && <p className="text-suave">Ref. {pedido.pagos.at(-1)!.referencia}</p>}
    </div>
  );
}

export function Historial({ pedido }: { pedido: Pedido }) {
  return (
    <ol className="space-y-3 border-l border-linea pl-5 text-sm">
      {[...pedido.eventos].reverse().map((e, i) => (
        <li key={i} className="relative">
          <span className="absolute top-1.5 -left-[25px] h-2 w-2 rounded-full bg-tinta" />
          <div className="flex flex-wrap items-center gap-2">
            <InsigniaEstado estado={e.a} />
            <span className="text-suave">{fechaYHora(e.creado)}</span>
          </div>
          {e.nota && <p className="mt-1 text-suave">{e.nota}</p>}
        </li>
      ))}
    </ol>
  );
}
