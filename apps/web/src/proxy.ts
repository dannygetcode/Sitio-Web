import { type NextRequest, NextResponse } from 'next/server';

/**
 * Comprobación optimista: si no hay cookie de sesión, manda a ingresar antes de renderizar.
 * La autorización real (token válido, rol ADMIN) la hace la API en cada petición.
 */
export function proxy(req: NextRequest) {
  if (req.cookies.has('lanas_sesion')) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/ingresar';
  url.search = `?siguiente=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/cuenta/:ruta*', '/checkout', '/admin/:ruta*'] };
