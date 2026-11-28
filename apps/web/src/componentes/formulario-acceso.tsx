'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { api, mensajeDe } from '@/lib/api';
import type { Usuario } from '@/lib/tipos';
import { Aviso } from './ui';

/** Solo se permite volver a rutas internas: evita redirecciones abiertas con ?siguiente=https://… */
function destinoSeguro(v: string | null, rol: Usuario['rol']) {
  if (v && v.startsWith('/') && !v.startsWith('//')) return v;
  return rol === 'ADMIN' ? '/admin' : '/cuenta';
}

export function FormularioAcceso({ modo }: { modo: 'ingresar' | 'registro' }) {
  const siguiente = useSearchParams().get('siguiente');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const registro = modo === 'registro';

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setEnviando(true);
    setError(null);
    try {
      const u = await api<Usuario>(registro ? '/auth/registro' : '/auth/login', {
        method: 'POST',
        json: registro ? { nombre: d.nombre, email: d.email, password: d.password, ...(d.telefono ? { telefono: d.telefono } : {}) } : { email: d.email, password: d.password },
      });
      // Navegación completa: descarta prefetches hechos sin sesión (que el proxy redirigió a /ingresar).
      window.location.assign(destinoSeguro(siguiente, u.rol));
    } catch (err) {
      setError(mensajeDe(err));
      setEnviando(false);
    }
  }

  const otro = registro ? '/ingresar' : '/registro';
  const conSiguiente = siguiente ? `${otro}?siguiente=${encodeURIComponent(siguiente)}` : otro;

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="font-display text-3xl">{registro ? 'Crea tu cuenta' : 'Ingresa'}</h1>
      <p className="mt-2 text-sm text-suave">
        {registro ? 'Para seguir tus pedidos y comprar más rápido.' : 'Para comprar y ver el estado de tus pedidos.'}
      </p>
      <form onSubmit={enviar} className="mt-8 space-y-4">
        {registro && (
          <div>
            <label className="etiqueta" htmlFor="nombre">Nombre</label>
            <input id="nombre" name="nombre" required minLength={2} maxLength={120} className="campo" autoComplete="name" />
          </div>
        )}
        <div>
          <label className="etiqueta" htmlFor="email">Correo</label>
          <input id="email" name="email" type="email" required maxLength={160} className="campo" autoComplete="email" />
        </div>
        <div>
          <label className="etiqueta" htmlFor="password">Contraseña</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={registro ? 8 : 1}
            maxLength={72}
            className="campo"
            autoComplete={registro ? 'new-password' : 'current-password'}
          />
          {registro && <p className="mt-1 text-xs text-suave">Mínimo 8 caracteres.</p>}
        </div>
        {registro && (
          <div>
            <label className="etiqueta" htmlFor="telefono">Celular <span className="font-normal text-suave">(opcional)</span></label>
            <input id="telefono" name="telefono" pattern="\+?[0-9 ]{7,15}" inputMode="tel" className="campo" autoComplete="tel" />
          </div>
        )}
        {error && <Aviso>{error}</Aviso>}
        <button className="btn-primario w-full" disabled={enviando}>
          {enviando ? 'Un momento…' : registro ? 'Crear cuenta' : 'Ingresar'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-suave">
        {registro ? '¿Ya tienes cuenta?' : '¿Primera vez?'}{' '}
        <Link href={conSiguiente} className="font-medium text-tinta underline">
          {registro ? 'Ingresa' : 'Crea una cuenta'}
        </Link>
      </p>
    </div>
  );
}
