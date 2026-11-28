import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FormularioAcceso } from '@/componentes/formulario-acceso';

export const metadata: Metadata = { title: 'Ingresar' };

export default function Ingresar() {
  return (
    <Suspense>
      <FormularioAcceso modo="ingresar" />
    </Suspense>
  );
}
