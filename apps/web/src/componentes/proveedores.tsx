'use client';

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';
import type { Usuario } from '@/lib/tipos';

// ---------- Sesión ----------

type Sesion = {
  usuario: Usuario | null;
  cargando: boolean;
  recargar: () => Promise<void>;
  salir: () => Promise<void>;
};

const ContextoSesion = createContext<Sesion | null>(null);

function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    try {
      setUsuario(await api<Usuario>('/auth/yo'));
    } catch {
      setUsuario(null);
    } finally {
      setCargando(false);
    }
  }, []);

  const salir = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUsuario(null);
  }, []);

  useEffect(() => {
    api<Usuario>('/auth/yo')
      .then(setUsuario, () => setUsuario(null))
      .finally(() => setCargando(false));
  }, []);

  const valor = useMemo(() => ({ usuario, cargando, recargar, salir }), [usuario, cargando, recargar, salir]);
  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>;
}

export function useSesion() {
  const c = useContext(ContextoSesion);
  if (!c) throw new Error('useSesion fuera del proveedor');
  return c;
}

// ---------- Carrito ----------
// Vive en localStorage: funciona sin cuenta y sobrevive a recargas. Solo guarda qué y cuánto;
// precios y stock siempre se piden a la API (POST /carrito/cotizar).

export type LineaCarrito = { varianteId: number; cantidad: number; slug: string; nombre: string; talla: string; precio: number; imagen: string | null };

const CLAVE = 'lanas_carrito';
const MAX_UNIDADES = 10;
const oyentes = new Set<() => void>();
let instantanea: LineaCarrito[] = [];
let leido = false;

function leer(): LineaCarrito[] {
  if (!leido && typeof window !== 'undefined') {
    leido = true;
    try {
      const v = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
      instantanea = Array.isArray(v) ? v.filter((l) => Number.isInteger(l?.varianteId) && Number.isInteger(l?.cantidad)) : [];
    } catch {
      instantanea = [];
    }
  }
  return instantanea;
}

function escribir(lineas: LineaCarrito[]) {
  instantanea = lineas;
  localStorage.setItem(CLAVE, JSON.stringify(lineas));
  oyentes.forEach((o) => o());
}

function suscribir(o: () => void) {
  oyentes.add(o);
  const enOtraPestana = (e: StorageEvent) => {
    if (e.key === CLAVE) {
      leido = false;
      o();
    }
  };
  window.addEventListener('storage', enOtraPestana);
  return () => {
    oyentes.delete(o);
    window.removeEventListener('storage', enOtraPestana);
  };
}

const VACIO: LineaCarrito[] = [];

export function useCarrito() {
  const lineas = useSyncExternalStore(suscribir, leer, () => VACIO);
  return useMemo(
    () => ({
      lineas,
      unidades: lineas.reduce((s, l) => s + l.cantidad, 0),
      agregar(l: LineaCarrito) {
        const actual = leer();
        const existe = actual.find((x) => x.varianteId === l.varianteId);
        escribir(
          existe
            ? actual.map((x) => (x.varianteId === l.varianteId ? { ...x, cantidad: Math.min(MAX_UNIDADES, x.cantidad + l.cantidad) } : x))
            : [...actual, { ...l, cantidad: Math.min(MAX_UNIDADES, l.cantidad) }],
        );
      },
      cambiar(varianteId: number, cantidad: number) {
        escribir(leer().map((x) => (x.varianteId === varianteId ? { ...x, cantidad: Math.max(1, Math.min(MAX_UNIDADES, cantidad)) } : x)));
      },
      quitar(varianteId: number) {
        escribir(leer().filter((x) => x.varianteId !== varianteId));
      },
      vaciar() {
        escribir([]);
      },
    }),
    [lineas],
  );
}

export function Proveedores({ children }: { children: ReactNode }) {
  return <ProveedorSesion>{children}</ProveedorSesion>;
}
