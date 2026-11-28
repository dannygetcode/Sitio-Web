import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Esqueleto } from '@/componentes/ui';
import { producto } from '@/lib/api-servidor';
import { cop } from '@/lib/formato';
import { Compra, Galeria } from './cliente';

async function Ficha({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await producto(slug);
  if (!p) notFound();

  return (
    <div className="grid gap-10 md:grid-cols-[1.15fr_1fr]">
      <Galeria imagenes={p.imagenes} />
      <div>
        <nav className="text-sm text-suave" aria-label="Ruta">
          <Link href="/catalogo" className="hover:text-tinta">Catálogo</Link> /{' '}
          <Link href={`/catalogo?categoria=${p.categoria.slug}`} className="hover:text-tinta">{p.categoria.nombre}</Link>
        </nav>
        <h1 className="mt-3 font-display text-3xl leading-tight sm:text-4xl">{p.nombre}</h1>
        <p className="mt-3 text-xl">{cop(p.precio)}</p>
        <Compra producto={{ slug: p.slug, nombre: p.nombre, precio: p.precio, imagen: p.imagenes[0]?.url ?? null, variantes: p.variantes }} />
        <div className="mt-10 space-y-6 border-t border-linea pt-6 text-sm leading-relaxed">
          <section>
            <h2 className="font-medium">Descripción</h2>
            <p className="mt-2 whitespace-pre-line text-suave">{p.descripcion}</p>
          </section>
          {p.cuidados && (
            <section>
              <h2 className="font-medium">Cuidados</h2>
              <p className="mt-2 whitespace-pre-line text-suave">{p.cuidados}</p>
            </section>
          )}
          <section>
            <h2 className="font-medium">Envío</h2>
            <p className="mt-2 text-suave">Despachamos a todo Colombia en 3 a 6 días hábiles. Gratis en compras desde {cop(150000)}.</p>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function PaginaProducto({ params }: PageProps<'/producto/[slug]'>) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Suspense
        fallback={
          <div className="grid gap-10 md:grid-cols-[1.15fr_1fr]">
            <Esqueleto className="aspect-[4/5]" />
            <div className="space-y-4">
              <Esqueleto className="h-8 w-3/4" />
              <Esqueleto className="h-6 w-1/4" />
              <Esqueleto className="h-12 w-full" />
            </div>
          </div>
        }
      >
        <Ficha params={params} />
      </Suspense>
    </div>
  );
}
