import Link from 'next/link';
import { Titulo } from '../../marco';
import { FormularioProducto } from '../formulario';

export default function NuevoProducto() {
  return (
    <>
      <Link href="/admin/productos" className="text-sm text-suave hover:text-tinta">← Productos</Link>
      <div className="mt-4">
        <Titulo>Nuevo producto</Titulo>
        <FormularioProducto />
      </div>
    </>
  );
}
