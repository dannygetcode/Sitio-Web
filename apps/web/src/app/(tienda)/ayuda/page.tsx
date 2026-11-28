import type { Metadata } from 'next';
import { cop } from '@/lib/formato';

export const metadata: Metadata = { title: 'Envíos, pagos y cambios' };

const PREGUNTAS: [string, string][] = [
  ['¿Cuánto cuesta el envío?', `${cop(12000)} a cualquier ciudad de Colombia. Es gratis si tu compra suma ${cop(150000)} o más.`],
  ['¿Cuánto tarda?', 'Despachamos en 1 a 2 días hábiles después de confirmar el pago. La transportadora entrega en 3 a 6 días hábiles. Cuando sale tu pedido verás el número de guía en tu cuenta.'],
  ['¿Cómo pago?', 'Por Nequi, Daviplata o transferencia Bancolombia: al confirmar el pedido te mostramos el valor y el código que debes poner en la descripción. También puedes pagar en efectivo al recibir.'],
  ['¿Cuánto tiempo tengo para pagar?', '48 horas. Pasado ese plazo el pedido se cancela solo y los productos vuelven a estar disponibles para otros clientes.'],
  ['¿Puedo cancelar?', 'Sí, desde tu cuenta, mientras el pedido esté pendiente de pago. Si ya pagaste, escríbenos y lo resolvemos.'],
  ['¿Hacen cambios?', 'Aceptamos cambios por talla dentro de los 8 días siguientes a la entrega, si la prenda no se ha usado ni lavado. El envío del cambio corre por tu cuenta.'],
  ['¿Cómo cuido la lana?', 'Lava a mano en agua fría con jabón neutro, sin retorcer. Seca a la sombra sobre una superficie plana para que no pierda la forma.'],
];

export default function Ayuda() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-3xl">Envíos, pagos y cambios</h1>
      <dl className="mt-8 divide-y divide-linea border-y border-linea">
        {PREGUNTAS.map(([p, r]) => (
          <div key={p} className="py-5">
            <dt className="font-medium">{p}</dt>
            <dd className="mt-2 text-suave">{r}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
