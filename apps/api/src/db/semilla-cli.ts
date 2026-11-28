import { leerConfig } from '../config';
import { crearBaseDatos } from './conexion';
import { sembrar } from './semilla';

async function main() {
  const c = leerConfig();
  const base = await crearBaseDatos({ url: c.databaseUrl, carpetaPglite: c.carpetaPglite });
  await sembrar(base.db, c.admin);
  console.log('Catálogo inicial cargado');
  await base.cerrar();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
