import { expect, test } from '@playwright/test';

// Genera las capturas del README: CAPTURAS=1 npx playwright test capturas --project escritorio
test.skip(!process.env.CAPTURAS, 'Solo bajo demanda');

const DESTINO = '../../docs/capturas';

test('capturas para la documentación', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const foto = (nombre: string) => page.screenshot({ path: `${DESTINO}/${nombre}.png` });

  await page.goto('/');
  await expect(page.getByText('En el taller ahora')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await foto('01-inicio');

  await page.goto('/catalogo?categoria=conjuntos');
  await page.waitForLoadState('networkidle');
  await foto('02-catalogo');

  await page.goto('/producto/chaleco-de-lana');
  await page.getByRole('button', { name: 'M', exact: true }).click();
  await page.waitForLoadState('networkidle');
  await foto('03-producto');
  await page.getByRole('button', { name: 'Agregar al carrito' }).click();
  await page.goto('/producto/conjunto-de-lana-verde');
  await page.getByRole('button', { name: 'Agregar al carrito' }).click();

  await page.goto('/carrito');
  await expect(page.getByText('Resumen')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await foto('04-carrito');

  await page.goto('/registro?siguiente=/checkout');
  await page.getByLabel('Nombre').fill('Laura Gómez');
  await page.getByLabel('Correo').fill(`laura-${Date.now()}@correo.co`);
  await page.getByLabel('Contraseña').fill('clave-segura-1');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('heading', { name: 'Finalizar compra' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Celular').fill('300 123 4567');
  await page.getByLabel('Departamento').selectOption('Antioquia');
  await page.getByLabel('Ciudad o municipio').fill('Medellín');
  await page.getByLabel('Dirección', { exact: true }).fill('Carrera 43A # 1-50, apto 802');
  await foto('05-checkout');
  await page.getByRole('button', { name: 'Confirmar pedido' }).click();
  await expect(page.getByText('Paga por transferencia')).toBeVisible();
  await foto('06-pedido-cliente');
  const codigo = (await page.locator('h1 .font-mono').textContent())!.trim();

  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const admin = await ctx.newPage();
  await admin.goto('/ingresar?siguiente=/admin');
  await admin.getByLabel('Correo').fill('admin@lanasdesali.local');
  await admin.getByLabel('Contraseña').fill('admin-local-123');
  await admin.getByRole('button', { name: 'Ingresar' }).click();
  await expect(admin.getByText('Pedidos recientes')).toBeVisible();
  await admin.waitForLoadState('networkidle');
  await admin.screenshot({ path: `${DESTINO}/07-admin-resumen.png` });

  await admin.goto('/admin/pedidos');
  await expect(admin.getByRole('link', { name: codigo })).toBeVisible();
  await admin.screenshot({ path: `${DESTINO}/08-admin-pedidos.png` });

  await admin.goto(`/admin/pedidos/${codigo}`);
  await expect(admin.getByRole('button', { name: 'Confirmar pago' })).toBeVisible();
  await admin.screenshot({ path: `${DESTINO}/09-admin-pedido.png` });

  await admin.goto('/admin/productos/chaleco-de-lana');
  await expect(admin.getByText('Tallas y stock')).toBeVisible();
  await admin.waitForLoadState('networkidle');
  await admin.screenshot({ path: `${DESTINO}/10-admin-producto.png`, fullPage: true });
  await ctx.close();

  const movil = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const m = await movil.newPage();
  await m.goto('/producto/conjunto-de-lana-rojo');
  await m.waitForLoadState('networkidle');
  await m.screenshot({ path: `${DESTINO}/11-movil-producto.png` });
  await movil.close();
});
