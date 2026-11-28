import { eq } from 'drizzle-orm';
import { pedidos } from '../src/db/esquema';
import { ServicioPedidos } from '../src/pedidos/pedidos';
import { admin, clave, cliente, crearEntorno, DIRECCION, type Entorno, fijarStock, stock, varianteDe } from './ayudantes';

describe('carrito y compra', () => {
  let e: Entorno;
  beforeAll(async () => (e = await crearEntorno()));
  afterAll(() => e.app.close());

  it('cotiza con precios del servidor y avisa faltantes sin fallar', async () => {
    const rojo = await varianteDe(e, 'conjunto-de-lana-rojo');
    const guanteRojo = await varianteDe(e, 'guantes-de-lana-rojo'); // stock 0 en la semilla
    const r = await e
      .http()
      .post('/api/carrito/cotizar')
      .send({ lineas: [{ varianteId: rojo.id, cantidad: 1 }, { varianteId: guanteRojo.id, cantidad: 1 }, { varianteId: 99999, cantidad: 1 }] })
      .expect(200);
    expect(r.body.subtotal).toBe(75900);
    expect(r.body.envio).toBe(12000);
    expect(r.body.total).toBe(87900);
    expect(r.body.lineas.map((l: { motivo?: string }) => l.motivo)).toEqual([undefined, 'STOCK_INSUFICIENTE', 'NO_DISPONIBLE']);
  });

  it('comprar exige sesión', async () => {
    const r = await e.http().post('/api/pedidos').send({});
    expect(r.status).toBe(401);
  });

  it('crea el pedido, descuenta stock, congela precios y da instrucciones de pago', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-verde');
    const antes = await stock(e, v.id);
    const r = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 2 }], metodoPago: 'NEQUI', direccion: DIRECCION })
      .expect(201);
    expect(r.body).toMatchObject({ estado: 'PENDIENTE_PAGO', subtotal: 151800, envio: 0, total: 151800 });
    expect(r.body.codigo).toMatch(/^LS-\d{6}-[A-Z2-9]{6}$/);
    expect(r.body.items[0]).toMatchObject({ precioUnitario: 75900, cantidad: 2 });
    expect(r.body.instrucciones.pasos.join(' ')).toContain(r.body.codigo);
    expect(new Date(r.body.venceEn).getTime()).toBeGreaterThan(Date.now() + 47 * 3_600_000);
    expect(await stock(e, v.id)).toBe(antes - 2);

    const lista = await agente.get('/api/pedidos').expect(200);
    expect(lista.body[0].codigo).toBe(r.body.codigo);
  });

  it('ignora precios enviados por el navegador', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'guantes-de-lana-rosa');
    const r = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 1, precio: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION });
    expect(r.status).toBe(400); // campo no permitido
  });

  it('la misma Idempotency-Key no duplica el pedido ni el descuento', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-negro');
    const antes = await stock(e, v.id);
    const k = clave();
    const cuerpo = { lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'DAVIPLATA', direccion: DIRECCION };
    const [a, b] = await Promise.all([
      agente.post('/api/pedidos').set('Idempotency-Key', k).send(cuerpo),
      agente.post('/api/pedidos').set('Idempotency-Key', k).send(cuerpo),
    ]);
    expect(a.body.codigo).toBeDefined();
    expect(b.body.codigo).toBe(a.body.codigo);
    expect(await stock(e, v.id)).toBe(antes - 1);
  });

  it('sin Idempotency-Key responde 422', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-negro');
    const r = await agente.post('/api/pedidos').send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION });
    expect(r.status).toBe(422);
    expect(r.body.codigo).toBe('IDEMPOTENCIA_REQUERIDA');
  });

  it('con una sola unidad y diez compras simultáneas, solo una gana (sin sobreventa)', async () => {
    const v = await varianteDe(e, 'chaleco-de-lana', 'M');
    await fijarStock(e, v.id, 1);
    const compradores = await Promise.all(Array.from({ length: 10 }, () => cliente(e)));
    const respuestas = await Promise.all(
      compradores.map(({ agente }) =>
        agente.post('/api/pedidos').set('Idempotency-Key', clave()).send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION }),
      ),
    );
    const estados = respuestas.map((r) => r.status).sort();
    expect(estados.filter((s) => s === 201)).toHaveLength(1);
    expect(estados.filter((s) => s === 409)).toHaveLength(9);
    expect(respuestas.find((r) => r.status === 409)!.body.codigo).toBe('STOCK_INSUFICIENTE');
    expect(await stock(e, v.id)).toBe(0);
  });

  it('un pedido con un producto agotado no descuenta nada de los demás (transacción)', async () => {
    const { agente } = await cliente(e);
    const ok = await varianteDe(e, 'guantes-de-lana-blanco');
    const agotado = await varianteDe(e, 'guantes-de-lana-rojo');
    const antes = await stock(e, ok.id);
    const r = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: ok.id, cantidad: 1 }, { varianteId: agotado.id, cantidad: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION });
    expect(r.status).toBe(409);
    expect(await stock(e, ok.id)).toBe(antes);
  });

  it('el cliente cancela su pedido pendiente y el stock vuelve', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-blanco');
    const antes = await stock(e, v.id);
    const p = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'BANCOLOMBIA', direccion: DIRECCION })
      .expect(201);
    const r = await agente.post(`/api/pedidos/${p.body.codigo}/cancelar`).expect(200);
    expect(r.body.estado).toBe('CANCELADO');
    expect(r.body.pagos[0].estado).toBe('RECHAZADO');
    expect(await stock(e, v.id)).toBe(antes);
    const otraVez = await agente.post(`/api/pedidos/${p.body.codigo}/cancelar`);
    expect(otraVez.status).toBe(409);
  });

  it('un cliente no puede ver ni cancelar pedidos de otro', async () => {
    const duenio = await cliente(e);
    const intruso = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-rojo');
    const p = await duenio.agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION })
      .expect(201);
    expect((await intruso.agente.get(`/api/pedidos/${p.body.codigo}`)).status).toBe(404);
    expect((await intruso.agente.post(`/api/pedidos/${p.body.codigo}/cancelar`)).status).toBe(404);
  });

  it('contra entrega pasa directo a preparación sin vencimiento', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-rojo');
    const r = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'CONTRA_ENTREGA', direccion: DIRECCION })
      .expect(201);
    expect(r.body.estado).toBe('EN_PREPARACION');
    expect(r.body.venceEn).toBeNull();
    expect((await agente.post(`/api/pedidos/${r.body.codigo}/cancelar`)).status).toBe(409);
  });

  it('los pedidos por transferencia vencidos se cancelan y liberan stock', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-morado-con-obsequio');
    const antes = await stock(e, v.id);
    const p = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION })
      .expect(201);
    await e.base.db.update(pedidos).set({ venceEn: new Date(Date.now() - 1000) }).where(eq(pedidos.codigo, p.body.codigo));

    const vencidos = await e.app.get(ServicioPedidos).vencerPendientes();
    expect(vencidos).toBeGreaterThanOrEqual(1);
    const r = await agente.get(`/api/pedidos/${p.body.codigo}`).expect(200);
    expect(r.body.estado).toBe('CANCELADO');
    expect(r.body.eventos.at(-1).nota).toBe('Venció el plazo de pago');
    expect(await stock(e, v.id)).toBe(antes);
  });

  it('el administrador ve el pedido con los datos del cliente', async () => {
    const { agente, email } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-rojo');
    const p = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION })
      .expect(201);
    const adm = await admin(e);
    const r = await adm.get(`/api/admin/pedidos/${p.body.codigo}`).expect(200);
    expect(r.body.cliente.email).toBe(email);
  });
});
