import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { RejillaEsqueleto, TarjetaProducto } from '@/componentes/ui';
import { listarProductos } from '@/lib/api-servidor';
import { cop } from '@/lib/formato';

async function Destacados() {
  const { productos } = await listarProductos({ porPagina: 8 });
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {productos.map((p) => (
        <TarjetaProducto key={p.id} p={p} />
      ))}
    </div>
  );
}

export default function Inicio() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-16 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div>
          <p className="text-sm tracking-wide text-granate uppercase">Tejido a mano en Colombia</p>
          <h1 className="mt-3 font-display text-4xl leading-[1.1] tracking-tight sm:text-5xl">Abrigo hecho punto por punto.</h1>
          <p className="mt-5 max-w-md text-lg text-suave">
            Conjuntos, guantes y chalecos de lana. Cada pieza se teje por encargo en pequeñas tandas, así que el stock es limitado.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/catalogo" className="btn-primario px-6">
              Ver el catálogo
            </Link>
            <Link href="/catalogo?categoria=regalos" className="btn-secundario px-6">
              Para regalar
            </Link>
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-linea pt-6 text-sm">
            <div>
              <dt className="text-suave">Envío</dt>
              <dd className="mt-1 font-medium">Gratis desde {cop(150000)}</dd>
            </div>
            <div>
              <dt className="text-suave">Pagos</dt>
              <dd className="mt-1 font-medium">Nequi, Daviplata o contra entrega</dd>
            </div>
            <div>
              <dt className="text-suave">Entrega</dt>
              <dd className="mt-1 font-medium">3 a 6 días hábiles</dd>
            </div>
          </dl>
        </div>
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl md:aspect-[5/6]">
          <Image
            src="/productos/conjunto-de-lana-rojo-1.webp"
            alt="Conjunto de lana rojo tejido a mano"
            fill
            priority
            sizes="(min-width: 768px) 45vw, 100vw"
            className="object-cover"
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="font-display text-2xl">En el taller ahora</h2>
          <Link href="/catalogo" className="text-sm text-suave hover:text-tinta">
            Ver todo →
          </Link>
        </div>
        <Suspense fallback={<RejillaEsqueleto n={8} />}>
          <Destacados />
        </Suspense>
      </section>

      <section className="mx-auto mt-20 grid max-w-6xl gap-6 px-4 sm:grid-cols-3">
        {[
          ['Lana seleccionada', 'Fibras suaves que no pican, teñidas en tonos que duran lavada tras lavada.'],
          ['Hecho por encargo', 'Tejemos en tandas pequeñas. Si algo se agota, vuelve en unas semanas.'],
          ['Compra tranquila', 'Paga por transferencia o al recibir. Sigues tu pedido desde tu cuenta.'],
        ].map(([t, d]) => (
          <div key={t} className="border-t border-tinta pt-4">
            <h3 className="font-display text-lg">{t}</h3>
            <p className="mt-2 text-sm text-suave">{d}</p>
          </div>
        ))}
      </section>
    </>
  );
}
