'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Aviso, Esqueleto } from '@/componentes/ui';
import { api, mensajeDe } from '@/lib/api';
import type { Producto } from '@/lib/tipos';
import { Titulo } from '../../marco';
import { FormularioProducto } from '../formulario';

function Editor() {
  const { slug } = useParams<{ slug: string }>();
  const [p, setP] = useState<Producto | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Producto>(`/admin/productos/${encodeURIComponent(slug)}`).then(setP).catch((e) => setError(mensajeDe(e)));
  }, [slug]);

  if (error) return <Aviso>{error}</Aviso>;
  if (!p || p.slug !== slug) return <Esqueleto className="h-96" />;
  return (
    <>
      <Titulo accion={p.activo ? <Link href={`/producto/${p.slug}`} className="btn-secundario">Ver en la tienda</Link> : undefined}>{p.nombre}</Titulo>
      <FormularioProducto key={p.id} producto={p} />
    </>
  );
}

export default function EditarProducto() {
  return (
    <>
      <Link href="/admin/productos" className="text-sm text-suave hover:text-tinta">← Productos</Link>
      <div className="mt-4">
        <Suspense>
          <Editor />
        </Suspense>
      </div>
    </>
  );
}
