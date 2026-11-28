import { expect, type Page, test } from '@playwright/test';

const ADMIN = { email: 'admin@lanasdesali.local', password: 'admin-local-123' };

async function ingresar(page: Page, email: string, password: string) {
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

test('recorrido completo: compra del cliente y despacho desde el panel', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const email = `e2e-${Date.now()}@prueba.co`;

  // 1. El cliente encuentra un producto y lo agrega al carrito sin tener cuenta.
  await page.goto('/');
  await page.getByRole('link', { name: 'Ver el catálogo' }).click();
  await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
  await page.getByRole('link', { name: /Chaleco de lana/ }).first().click();
  await page.getByRole('button', { name: 'M', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar al carrito' }).click();
  await expect(page.getByRole('link', { name: /Carrito, 1 productos/ })).toBeVisible();

  // 2. El carrito cotiza con la API y avisa cuánto falta para el envío gratis.
  await page.getByRole('link', { name: 'Ir al carrito' }).click();
  await expect(page.getByText('Te faltan')).toBeVisible();
  await page.getByRole('link', { name: 'Continuar con la compra' }).click();

  // 3. Sin sesión, el checkout manda a ingresar; se registra y vuelve.
  await expect(page).toHaveURL(/\/ingresar\?siguiente=%2Fcheckout/);
  await page.getByRole('link', { name: 'Crea una cuenta' }).click();
  await page.getByLabel('Nombre').fill('Laura Gómez');
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill('clave-segura-1');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('heading', { name: 'Finalizar compra' })).toBeVisible();
  await page.waitForLoadState('networkidle');

  // 4. Dirección y pago por Nequi.
  await page.getByLabel('Celular').fill('3001234567');
  await page.getByLabel('Departamento').selectOption('Antioquia');
  await page.getByLabel('Ciudad o municipio').fill('Medellín');
  await page.getByLabel('Dirección', { exact: true }).fill('Carrera 43A # 1-50');
  await page.getByRole('button', { name: 'Confirmar pedido' }).click();

  await expect(page.getByText(/Recibimos tu pedido LS-/)).toBeVisible();
  await expect(page.getByText('Paga por transferencia')).toBeVisible();
  const codigo = (await page.locator('h1 .font-mono').textContent())!.trim();
  expect(codigo).toMatch(/^LS-\d{6}-[A-Z2-9]{6}$/);
  await expect(page.getByRole('link', { name: /Carrito, 0 productos/ })).toBeVisible();

  // 5. Administración confirma el pago, prepara y despacha con guía.
  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await admin.goto('/ingresar?siguiente=/admin');
  await ingresar(admin, ADMIN.email, ADMIN.password);
  await expect(admin.getByRole('heading', { name: 'Resumen' })).toBeVisible();
  await admin.getByRole('link', { name: /Pagos por confirmar/ }).click();
  await expect(admin.getByRole('link', { name: codigo })).toBeVisible();
  await admin.goto(`/admin/pedidos/${codigo}`);
  admin.once('dialog', (d) => d.accept());
  await admin.getByPlaceholder('Número de la transferencia').fill('NQ-778899');
  await admin.getByRole('button', { name: 'Confirmar pago' }).click();
  await admin.getByRole('button', { name: 'Pasar a preparación' }).click();
  await admin.getByPlaceholder('Número de guía').fill('SERVI-123456');
  await admin.getByRole('button', { name: 'Marcar como enviado' }).click();
  await expect(admin.getByText('Guía de envío: SERVI-123456')).toBeVisible();
  await adminCtx.close();

  // 6. El cliente ve el pedido enviado con su guía.
  await page.reload();
  await expect(page.getByText('Guía de envío: SERVI-123456')).toBeVisible();
  await expect(page.getByText('Enviado', { exact: true }).first()).toBeVisible();
});

test('un cliente no puede entrar al panel', async ({ page }) => {
  await page.goto('/registro');
  await page.getByLabel('Nombre').fill('Curioso');
  await page.getByLabel('Correo').fill(`curioso-${Date.now()}@prueba.co`);
  await page.getByLabel('Contraseña').fill('clave-segura-1');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/cuenta/);
  await page.goto('/admin');
  await expect(page.getByText('Esta sección es para administración')).toBeVisible();
});

test('el administrador crea un producto y aparece en la tienda', async ({ page }) => {
  const nombre = `Bufanda de prueba ${Date.now()}`;
  await page.goto('/ingresar?siguiente=/admin/productos/nuevo');
  await ingresar(page, ADMIN.email, ADMIN.password);
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('Descripción').fill('Bufanda larga tejida a mano en lana gruesa.');
  await page.getByLabel('Precio (COP)').fill('45900');
  await page.getByLabel('Categoría').selectOption('regalos');
  await page.getByLabel('Stock').fill('5');
  await page.getByRole('textbox').last().fill('/productos/conjunto-de-lana-verde-2.webp');
  await page.getByRole('button', { name: 'Crear producto' }).click();
  await expect(page.getByText('Cambios guardados.')).toBeVisible();

  await page.goto('/catalogo?categoria=regalos');
  await expect(page.getByRole('link', { name: new RegExp(nombre) })).toBeVisible();
});

test('catálogo usable en móvil @movil', async ({ page }) => {
  await page.goto('/catalogo');
  await page.getByRole('button', { name: 'Menú' }).click();
  await page.getByRole('navigation', { name: 'Principal móvil' }).getByRole('link', { name: 'Guantes' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Guantes', exact: true })).toBeVisible();
  await expect(page.getByText('Agotado').first()).toBeVisible();
});
