import { leerConfig } from '../config';
import { crearBaseDatos } from './conexion';

/** Aplica las migraciones pendientes y termina. Útil como paso previo al despliegue. */
async function main() {
  const c = leerConfig();
  const base = await crearBaseDatos({ url: c.databaseUrl, carpetaPglite: c.carpetaPglite });
  console.log(`Migraciones aplicadas (${base.motor})`);
  await base.cerrar();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
