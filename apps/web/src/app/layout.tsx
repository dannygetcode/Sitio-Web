import type { Metadata } from 'next';
import { Fraunces, Instrument_Sans } from 'next/font/google';
import { Proveedores } from '@/componentes/proveedores';
import './globals.css';

const titulo = Fraunces({ variable: '--font-titulo', subsets: ['latin'], axes: ['opsz'] });
const texto = Instrument_Sans({ variable: '--font-texto', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'Lanas de Sali · Prendas de lana tejidas a mano', template: '%s · Lanas de Sali' },
  description: 'Conjuntos, guantes y chalecos de lana tejidos a mano en Colombia. Envíos a todo el país.',
  icons: { icon: '/logo.png' },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es-CO" className={`${titulo.variable} ${texto.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Proveedores>{children}</Proveedores>
      </body>
    </html>
  );
}
