import Link from 'next/link';

export default function NoEncontrado() {
  return (
    <main className="mx-auto max-w-md flex-1 px-4 py-32 text-center">
      <p className="font-display text-6xl text-granate">404</p>
      <h1 className="mt-4 font-display text-2xl">No encontramos esta página</h1>
      <p className="mt-2 text-suave">Puede que el producto ya no esté disponible.</p>
      <Link href="/catalogo" className="btn-primario mt-8">Ir al catálogo</Link>
    </main>
  );
}
