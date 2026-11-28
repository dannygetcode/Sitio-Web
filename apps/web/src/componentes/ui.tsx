import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cop, ESTADOS } from '@/lib/formato';
import type { EstadoPedido, ProductoResumen } from '@/lib/tipos';

export function InsigniaEstado({ estado }: { estado: EstadoPedido }) {
  const e = ESTADOS[estado];
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${e.clase}`}>{e.texto}</span>;
}

export function Aviso({ tipo = 'error', children }: { tipo?: 'error' | 'info' | 'ok'; children: ReactNode }) {
  const clases = {
    error: 'border-red-200 bg-red-50 text-red-800',
    info: 'border-amber-200 bg-amber-50 text-amber-900',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  }[tipo];
  return (
    <div role={tipo === 'error' ? 'alert' : 'status'} className={`rounded-md border px-3 py-2 text-sm ${clases}`}>
      {children}
    </div>
  );
}

export function Esqueleto({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-linea/60 ${className}`} />;
}

export function TarjetaProducto({ p }: { p: ProductoResumen }) {
  const agotado = p.stock === 0;
  return (
    <Link href={`/producto/${p.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-linea/40">
        {p.imagen && (
          <Image
            src={p.imagen.url}
            alt={p.imagen.alt}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`object-cover transition-transform duration-500 group-hover:scale-[1.03] ${agotado ? 'opacity-60 grayscale' : ''}`}
          />
        )}
        {agotado && <span className="absolute top-3 left-3 rounded bg-tinta px-2 py-0.5 text-xs text-white">Agotado</span>}
        {!agotado && p.stock <= 3 && (
          <span className="absolute top-3 left-3 rounded bg-papel/90 px-2 py-0.5 text-xs text-granate">Últimas {p.stock}</span>
        )}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <h3 className="text-sm leading-snug group-hover:underline">{p.nombre}</h3>
        <p className="text-sm font-medium whitespace-nowrap">{cop(p.precio)}</p>
      </div>
    </Link>
  );
}

export function RejillaEsqueleto({ n = 4 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i}>
          <Esqueleto className="aspect-[4/5]" />
          <Esqueleto className="mt-3 h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}
