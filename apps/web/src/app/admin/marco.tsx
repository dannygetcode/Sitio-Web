'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { useSesion } from '@/componentes/proveedores';
import { Esqueleto } from '@/componentes/ui';

const SECCIONES = [
  { href: '/admin', texto: 'Resumen' },
  { href: '/admin/pedidos', texto: 'Pedidos' },
  { href: '/admin/productos', texto: 'Productos' },
  { href: '/admin/clientes', texto: 'Clientes' },
  { href: '/admin/auditoria', texto: 'Auditoría' },
];

export function MarcoAdmin({ children }: { children: ReactNode }) {
  const { usuario, cargando, salir } = useSesion();
  const router = useRouter();

  if (cargando) {
    return <div className="p-8"><Esqueleto className="h-8 w-48" /></div>;
  }
  // La API rechaza igual cualquier llamada sin rol ADMIN; esto solo evita mostrar un panel vacío.
  if (usuario?.rol !== 'ADMIN') {
    return (
      <main className="mx-auto max-w-md flex-1 px-4 py-32 text-center">
        <h1 className="font-display text-2xl">Esta sección es para administración</h1>
        <p className="mt-2 text-suave">Ingresa con una cuenta de administrador.</p>
        <Link href="/ingresar?siguiente=/admin" className="btn-primario mt-6">Ingresar</Link>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 bg-[#f4f1ec]">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-linea bg-papel md:flex">
        <Link href="/admin" className="px-5 py-5 font-display text-lg">Lanas de Sali</Link>
        <Suspense fallback={<NavLateral ruta="" />}>
          <NavLateralActiva />
        </Suspense>
        <div className="border-t border-linea p-4 text-xs text-suave">
          <p className="truncate">{usuario.email}</p>
          <div className="mt-2 flex gap-3">
            <Link href="/" className="hover:text-tinta">Ver tienda</Link>
            <button
              className="hover:text-tinta"
              onClick={async () => {
                await salir();
                router.push('/');
              }}
            >
              Salir
            </button>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <Suspense fallback={<NavMovil ruta="" />}>
          <NavMovilActiva />
        </Suspense>
        <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}

const activa = (ruta: string, href: string) => (href === '/admin' ? ruta === '/admin' : ruta.startsWith(href));

function NavLateral({ ruta }: { ruta: string }) {
  return (
    <nav className="flex-1 space-y-0.5 px-3 text-sm" aria-label="Panel">
      {SECCIONES.map((s) => (
        <Link
          key={s.href}
          href={s.href}
          aria-current={activa(ruta, s.href) ? 'page' : undefined}
          className={`block rounded-md px-3 py-2 ${activa(ruta, s.href) ? 'bg-crudo font-medium text-tinta' : 'text-suave hover:bg-crudo hover:text-tinta'}`}
        >
          {s.texto}
        </Link>
      ))}
    </nav>
  );
}

function NavMovil({ ruta }: { ruta: string }) {
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-linea bg-papel px-3 py-2 text-sm md:hidden" aria-label="Panel móvil">
      {SECCIONES.map((s) => (
        <Link key={s.href} href={s.href} className={`rounded-md px-3 py-1.5 whitespace-nowrap ${activa(ruta, s.href) ? 'bg-crudo font-medium' : 'text-suave'}`}>
          {s.texto}
        </Link>
      ))}
    </nav>
  );
}

const NavLateralActiva = () => <NavLateral ruta={usePathname()} />;
const NavMovilActiva = () => <NavMovil ruta={usePathname()} />;

export function Titulo({ children, accion }: { children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-2xl">{children}</h1>
      {accion}
    </div>
  );
}
