import Link from 'next/link';
import { Cabecera } from '@/componentes/cabecera';

export default function LayoutTienda({ children }: LayoutProps<'/'>) {
  return (
    <>
      <Cabecera />
      <main className="flex-1">{children}</main>
      <footer className="mt-24 border-t border-linea bg-papel">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 text-sm sm:grid-cols-3">
          <div>
            <p className="font-display text-lg">Lanas de Sali</p>
            <p className="mt-2 max-w-xs text-suave">Prendas de lana tejidas a mano, una por una. Hechas en Colombia.</p>
          </div>
          <div>
            <p className="font-medium">Comprar</p>
            <ul className="mt-2 space-y-1.5 text-suave">
              <li><Link href="/catalogo" className="hover:text-tinta">Catálogo</Link></li>
              <li><Link href="/cuenta" className="hover:text-tinta">Mis pedidos</Link></li>
              <li><Link href="/ayuda" className="hover:text-tinta">Envíos, pagos y cambios</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-medium">Cuidado de la lana</p>
            <p className="mt-2 text-suave">Lava a mano en agua fría con jabón neutro y seca a la sombra sobre una superficie plana.</p>
          </div>
        </div>
      </footer>
    </>
  );
}
