import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { RejillaEsqueleto, TarjetaProducto } from '@/componentes/ui';
import { categorias, listarProductos } from '@/lib/api-servidor';

export const metadata: Metadata = { title: 'Catálogo' };

type Filtros = { categoria?: string; q?: string; pagina?: string };

async function Resultados({ filtros }: { filtros: Promise<Filtros> }) {
  const f = await filtros;
  const pagina = Math.max(1, Number(f.pagina) || 1);
  const [r, cats] = await Promise.all([listarProductos({ categoria: f.categoria, q: f.q, pagina, porPagina: 12 }), categorias()]);
  const paginas = Math.ceil(r.total / r.porPagina);
  const enlace = (cambios: Partial<Filtros>) => {
    const p = new URLSearchParams(Object.entries({ ...f, ...cambios }).filter(([, v]) => v) as [string, string][]);
    return `/catalogo${p.size ? `?${p}` : ''}`;
  };
  const actual = cats.find((c) => c.slug === f.categoria);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">{actual?.nombre ?? (f.q ? `Resultados para “${f.q}”` : 'Catálogo')}</h1>
          <p className="mt-1 text-sm text-suave">{r.total === 1 ? '1 producto' : `${r.total} productos`}</p>
        </div>
        <form action="/catalogo" className="flex gap-2" role="search">
          {f.categoria && <input type="hidden" name="categoria" value={f.categoria} />}
          <label htmlFor="q" className="sr-only">Buscar</label>
          <input id="q" name="q" defaultValue={f.q} placeholder="Buscar por nombre o color" className="campo w-60" />
          <button className="btn-secundario">Buscar</button>
        </form>
      </div>

      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Categorías">
        <Link href={enlace({ categoria: undefined, pagina: undefined })} className={chip(!f.categoria)}>
          Todo
        </Link>
        {cats.map((c) => (
          <Link key={c.slug} href={enlace({ categoria: c.slug, pagina: undefined })} className={chip(c.slug === f.categoria)}>
            {c.nombre}
          </Link>
        ))}
      </nav>

      {r.productos.length === 0 ? (
        <div className="mt-16 text-center text-suave">
          <p>No encontramos productos con ese filtro.</p>
          <Link href="/catalogo" className="mt-3 inline-block underline">Ver todo el catálogo</Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          {r.productos.map((p) => (
            <TarjetaProducto key={p.id} p={p} />
          ))}
        </div>
      )}

      {paginas > 1 && (
        <nav className="mt-12 flex justify-center gap-2" aria-label="Paginación">
          {Array.from({ length: paginas }, (_, i) => i + 1).map((n) => (
            <Link key={n} href={enlace({ pagina: String(n) })} aria-current={n === pagina ? 'page' : undefined} className={chip(n === pagina)}>
              {n}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}

const chip = (activo: boolean) =>
  `rounded-full border px-3.5 py-1.5 text-sm transition-colors ${activo ? 'border-tinta bg-tinta text-white' : 'border-linea bg-papel text-suave hover:border-tinta hover:text-tinta'}`;

export default function Catalogo({ searchParams }: PageProps<'/catalogo'>) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Suspense fallback={<RejillaEsqueleto n={8} />}>
        <Resultados filtros={searchParams as Promise<Filtros>} />
      </Suspense>
    </div>
  );
}
