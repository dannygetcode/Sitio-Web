import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FormularioAcceso } from '@/componentes/formulario-acceso';

export const metadata: Metadata = { title: 'Crear cuenta' };

export default function Registro() {
  return (
    <Suspense>
      <FormularioAcceso modo="registro" />
    </Suspense>
  );
}
