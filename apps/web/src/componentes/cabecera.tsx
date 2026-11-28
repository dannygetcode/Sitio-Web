'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useCarrito, useSesion } from './proveedores';

const NAV = [
  { href: '/catalogo', texto: 'Todo' },
  { href: '/catalogo?categoria=conjuntos', texto: 'Conjuntos' },
  { href: '/catalogo?categoria=guantes', texto: 'Guantes' },
  { href: '/catalogo?categoria=chalecos', texto: 'Chalecos' },
  { href: '/ayuda', texto: 'Envíos y pagos' },
];

export function Cabecera() {
  const { unidades } = useCarrito();
  const { usuario } = useSesion();
  const [abierto, setAbierto] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-linea bg-crudo/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Lanas de Sali, inicio">
          <Image src="/logo.png" alt="" width={36} height={36} className="rounded-full" priority />
          <span className="font-display text-xl tracking-tight">Lanas de Sali</span>
        </Link>

        <nav className="hidden flex-1 items-center gap-5 text-sm md:flex" aria-label="Principal">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-suave transition-colors hover:text-tinta">
              {n.texto}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 text-sm md:ml-0">
          {usuario?.rol === 'ADMIN' && (
            <Link href="/admin" className="btn-fantasma hidden sm:inline-flex">
              Panel
            </Link>
          )}
          <Suspense>
            <EnlaceCuenta />
          </Suspense>
          <Link href="/carrito" className="btn-secundario relative" aria-label={`Carrito, ${unidades} productos`}>
            Carrito
            {unidades > 0 && (
              <span className="min-w-5 rounded-full bg-granate px-1.5 text-center text-xs leading-5 text-white">{unidades}</span>
            )}
          </Link>
          <button className="btn-fantasma md:hidden" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-label="Menú">
            ☰
          </button>
        </div>
      </div>
      {abierto && (
        <nav className="border-t border-linea px-4 py-3 md:hidden" aria-label="Principal móvil">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setAbierto(false)} className="block py-2 text-suave">
              {n.texto}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

/** Lee la ruta actual para volver a ella después de ingresar; va en su propio Suspense. */
function EnlaceCuenta() {
  const { usuario, cargando } = useSesion();
  const ruta = usePathname();
  if (cargando) return null;
  return (
    <Link href={usuario ? '/cuenta' : `/ingresar?siguiente=${encodeURIComponent(ruta)}`} className="btn-fantasma">
      {usuario ? usuario.nombre.split(' ')[0] : 'Ingresar'}
    </Link>
  );
}
