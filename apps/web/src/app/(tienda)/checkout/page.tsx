'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { useCarrito, useSesion } from '@/componentes/proveedores';
import { Aviso } from '@/componentes/ui';
import { api, ErrorApi, mensajeDe } from '@/lib/api';
import { cop, METODOS } from '@/lib/formato';
import type { Cotizacion, MetodoPago, Pedido } from '@/lib/tipos';

const DEPARTAMENTOS = [
  'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bogotá D.C.', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá', 'Casanare', 'Cauca',
  'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño',
  'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda', 'San Andrés y Providencia', 'Santander', 'Sucre', 'Tolima',
  'Valle del Cauca', 'Vaupés', 'Vichada',
];

const AYUDA_METODO: Record<MetodoPago, string> = {
  NEQUI: 'Te damos los datos al confirmar. Tienes 48 horas para pagar.',
  DAVIPLATA: 'Te damos los datos al confirmar. Tienes 48 horas para pagar.',
  BANCOLOMBIA: 'Transferencia a cuenta de ahorros. Tienes 48 horas para pagar.',
  CONTRA_ENTREGA: 'Pagas en efectivo a la transportadora al recibir.',
};

/** La clave identifica este intento de compra: si el clic se repite o la red falla, la API no duplica el pedido. */
function claveDeIntento() {
  const k = sessionStorage.getItem('lanas_intento') ?? crypto.randomUUID();
  sessionStorage.setItem('lanas_intento', k);
  return k;
}

export default function Checkout() {
  const { lineas, vaciar } = useCarrito();
  const { usuario } = useSesion();
  const router = useRouter();
  const [cot, setCot] = useState<Cotizacion | null>(null);
  const [metodo, setMetodo] = useState<MetodoPago>('NEQUI');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (lineas.length === 0) return;
    api<Cotizacion>('/carrito/cotizar', { method: 'POST', json: { lineas: lineas.map(({ varianteId, cantidad }) => ({ varianteId, cantidad })) } })
      .then(setCot)
      .catch((e) => setError(mensajeDe(e)));
  }, [lineas]);

  if (lineas.length === 0 && !enviando) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="text-suave">No hay productos en el carrito.</p>
        <Link href="/catalogo" className="btn-primario mt-6">Ver el catálogo</Link>
      </div>
    );
  }

  async function confirmar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setEnviando(true);
    setError(null);
    try {
      const p = await api<Pedido>('/pedidos', {
        method: 'POST',
        headers: { 'Idempotency-Key': claveDeIntento() },
        json: {
          lineas: lineas.map(({ varianteId, cantidad }) => ({ varianteId, cantidad })),
          metodoPago: metodo,
          direccion: {
            nombre: d.nombre.trim(),
            telefono: d.telefono.replace(/[^\d+ ]/g, ''),
            departamento: d.departamento,
            ciudad: d.ciudad.trim(),
            direccion: d.direccion.trim(),
            ...(d.indicaciones?.trim() ? { indicaciones: d.indicaciones.trim() } : {}),
          },
        },
      });
      sessionStorage.removeItem('lanas_intento');
      vaciar();
      router.push(`/cuenta/pedidos/${p.codigo}?nuevo=1`);
    } catch (err) {
      setEnviando(false);
      if (err instanceof ErrorApi && err.estado === 401) {
        router.push('/ingresar?siguiente=/checkout');
        return;
      }
      if (err instanceof ErrorApi && err.codigo === 'STOCK_INSUFICIENTE') {
        sessionStorage.removeItem('lanas_intento');
        setError('Alguien se llevó las últimas unidades de un producto mientras comprabas. Revisa el carrito.');
        return;
      }
      setError(mensajeDe(err));
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-display text-3xl">Finalizar compra</h1>
      <form onSubmit={confirmar} className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <fieldset className="space-y-4">
            <legend className="mb-2 font-medium">Dirección de envío</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="etiqueta" htmlFor="nombre">Quién recibe</label>
                <input id="nombre" name="nombre" required minLength={3} maxLength={120} defaultValue={usuario?.nombre} className="campo" autoComplete="name" />
              </div>
              <div>
                <label className="etiqueta" htmlFor="telefono">Celular</label>
                <input id="telefono" name="telefono" required pattern="\+?[0-9 ]{7,15}" inputMode="tel" className="campo" autoComplete="tel" placeholder="300 123 4567" />
              </div>
              <div>
                <label className="etiqueta" htmlFor="departamento">Departamento</label>
                <select id="departamento" name="departamento" required className="campo" defaultValue="">
                  <option value="" disabled>Elige uno</option>
                  {DEPARTAMENTOS.map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
              <div>
                <label className="etiqueta" htmlFor="ciudad">Ciudad o municipio</label>
                <input id="ciudad" name="ciudad" required minLength={2} maxLength={60} className="campo" autoComplete="address-level2" />
              </div>
            </div>
            <div>
              <label className="etiqueta" htmlFor="direccion">Dirección</label>
              <input id="direccion" name="direccion" required minLength={5} maxLength={160} className="campo" autoComplete="street-address" placeholder="Calle 10 # 20-30, apto 401" />
            </div>
            <div>
              <label className="etiqueta" htmlFor="indicaciones">Indicaciones <span className="font-normal text-suave">(opcional)</span></label>
              <input id="indicaciones" name="indicaciones" maxLength={200} className="campo" placeholder="Barrio, conjunto, portería…" />
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 font-medium">Forma de pago</legend>
            <div className="space-y-2">
              {(Object.keys(METODOS) as MetodoPago[]).map((m) => (
                <label key={m} className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${m === metodo ? 'border-tinta bg-papel' : 'border-linea'}`}>
                  <input type="radio" name="metodo" value={m} checked={m === metodo} onChange={() => setMetodo(m)} className="mt-1 accent-granate" />
                  <span>
                    <span className="block text-sm font-medium">{METODOS[m]}</span>
                    <span className="block text-sm text-suave">{AYUDA_METODO[m]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <aside className="tarjeta h-fit p-5 lg:sticky lg:top-24">
          <h2 className="font-medium">Tu pedido</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {lineas.map((l) => (
              <li key={l.varianteId} className="flex justify-between gap-3">
                <span className="text-suave">{l.cantidad} × {l.nombre}{l.talla !== 'Única' ? ` (${l.talla})` : ''}</span>
              </li>
            ))}
          </ul>
          {cot && (
            <dl className="mt-4 space-y-2 border-t border-linea pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-suave">Subtotal</dt><dd>{cop(cot.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-suave">Envío</dt><dd>{cot.envio === 0 ? 'Gratis' : cop(cot.envio)}</dd></div>
              <div className="flex justify-between pt-2 text-base font-medium"><dt>Total</dt><dd>{cop(cot.total)}</dd></div>
            </dl>
          )}
          {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
          <button className="btn-primario mt-5 w-full" disabled={enviando || !cot || cot.lineas.some((l) => !l.disponible)}>
            {enviando ? 'Confirmando…' : 'Confirmar pedido'}
          </button>
          {cot?.lineas.some((l) => !l.disponible) && (
            <p className="mt-3 text-sm text-granate">Hay productos sin stock. <Link href="/carrito" className="underline">Revisa el carrito</Link>.</p>
          )}
          <p className="mt-3 text-xs text-suave">Al confirmar reservamos los productos para ti.</p>
        </aside>
      </form>
    </div>
  );
}
