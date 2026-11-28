import { admin, clave, cliente, crearEntorno, DIRECCION, type Entorno, stock, varianteDe } from './ayudantes';

describe('panel de administración', () => {
  let e: Entorno;
  beforeAll(async () => (e = await crearEntorno()));
  afterAll(() => e.app.close());

  it('un cliente recibe 403 en todas las rutas de admin; sin sesión, 401', async () => {
    const { agente } = await cliente(e);
    for (const ruta of ['/api/admin/resumen', '/api/admin/pedidos', '/api/admin/productos', '/api/admin/clientes', '/api/admin/auditoria']) {
      expect((await agente.get(ruta)).status).toBe(403);
      expect((await e.http().get(ruta)).status).toBe(401);
    }
  });

  it('crea un producto con variantes e imágenes y queda en el catálogo público', async () => {
    const adm = await admin(e);
    const r = await adm
      .post('/api/admin/productos')
      .send({
        nombre: 'Gorro de lana azul',
        slug: 'gorro-de-lana-azul',
        descripcion: 'Gorro tejido a mano en lana merino.',
        precio: 32900,
        categoria: 'guantes',
        variantes: [{ talla: 'Única', stock: 4 }],
        imagenes: [{ url: '/productos/guantes-de-lana-blanco-1.webp', alt: 'Gorro azul' }],
      })
      .expect(201);
    expect(r.body.variantes[0]).toMatchObject({ talla: 'Única', stock: 4 });
    expect(r.body.variantes[0].sku).toMatch(/^GORRODELANAAZUL-UNICA-/);
    await e.http().get('/api/catalogo/productos/gorro-de-lana-azul').expect(200);

    const dup = await adm.post('/api/admin/productos').send({ ...r.body, slug: 'gorro-de-lana-azul', categoria: 'guantes', variantes: [], imagenes: [] });
    expect(dup.status).toBe(400); // campos de respuesta no son parte del DTO
  });

  it('valida slug, precio, categoría y URL de imagen', async () => {
    const adm = await admin(e);
    const base = { nombre: 'Producto', slug: 'ok-slug', descripcion: 'Descripción suficiente.', precio: 10000, categoria: 'guantes', variantes: [], imagenes: [] };
    expect((await adm.post('/api/admin/productos').send({ ...base, slug: 'Con Espacios' })).status).toBe(400);
    expect((await adm.post('/api/admin/productos').send({ ...base, precio: -5 })).status).toBe(400);
    expect((await adm.post('/api/admin/productos').send({ ...base, imagenes: [{ url: 'javascript:alert(1)', alt: 'x' }] })).status).toBe(400);
    const cat = await adm.post('/api/admin/productos').send({ ...base, categoria: 'no-existe' });
    expect(cat.status).toBe(422);
    expect(cat.body.codigo).toBe('CATEGORIA_INVALIDA');
  });

  it('edita precio y stock, desactiva variantes omitidas y deja auditoría con el antes y el después', async () => {
    const adm = await admin(e);
    const p = (await adm.get('/api/admin/productos/chaleco-de-lana').expect(200)).body;
    const [s, m] = p.variantes;
    const r = await adm
      .patch(`/api/admin/productos/${p.id}`)
      .send({
        nombre: p.nombre,
        slug: p.slug,
        descripcion: p.descripcion,
        cuidados: p.cuidados,
        precio: 39900,
        categoria: p.categoria.slug,
        variantes: [
          { id: s.id, talla: 'S', stock: 9 },
          { id: m.id, talla: 'M', stock: 1 },
          { talla: 'XL', stock: 2 },
        ],
        imagenes: p.imagenes,
      })
      .expect(200);
    expect(r.body.precio).toBe(39900);
    const tallas = Object.fromEntries(r.body.variantes.map((v: { talla: string; activo: boolean; stock: number }) => [v.talla, v]));
    expect(tallas.S.stock).toBe(9);
    expect(tallas.L.activo).toBe(false);
    expect(tallas.XL.stock).toBe(2);

    const publico = await e.http().get('/api/catalogo/productos/chaleco-de-lana').expect(200);
    expect(publico.body.variantes.map((v: { talla: string }) => v.talla)).not.toContain('L');

    const aud = await adm.get('/api/admin/auditoria').expect(200);
    const reg = aud.body.registros.find((x: { accion: string }) => x.accion === 'PRODUCTO_EDITADO');
    expect(reg.datos.precio).toEqual({ de: 35900, a: 39900 });
  });

  it('desactivar un producto lo oculta del catálogo y de la compra', async () => {
    const adm = await admin(e);
    const p = (await adm.get('/api/admin/productos/guantes-de-lana-rosa').expect(200)).body;
    await adm.post(`/api/admin/productos/${p.id}/desactivar`).expect(200);
    expect((await e.http().get('/api/catalogo/productos/guantes-de-lana-rosa')).status).toBe(404);
    const cot = await e.http().post('/api/carrito/cotizar').send({ lineas: [{ varianteId: p.variantes[0].id, cantidad: 1 }] }).expect(200);
    expect(cot.body.lineas[0].motivo).toBe('NO_DISPONIBLE');
    await adm.post(`/api/admin/productos/${p.id}/activar`).expect(200);
  });

  it('ciclo completo: confirmar pago, preparar, enviar con guía y entregar', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-rojo');
    const p = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION })
      .expect(201);
    const codigo = p.body.codigo;
    const adm = await admin(e);

    const pagado = await adm.post(`/api/admin/pedidos/${codigo}/confirmar-pago`).send({ referencia: 'M123456' }).expect(200);
    expect(pagado.body.estado).toBe('PAGADO');
    expect(pagado.body.pagos[0]).toMatchObject({ estado: 'APROBADO', referencia: 'M123456' });
    expect(pagado.body.venceEn).toBeNull();

    // No se puede saltar estados
    const salto = await adm.post(`/api/admin/pedidos/${codigo}/estado`).send({ estado: 'ENTREGADO' });
    expect(salto.status).toBe(409);
    expect(salto.body.codigo).toBe('TRANSICION_INVALIDA');

    await adm.post(`/api/admin/pedidos/${codigo}/estado`).send({ estado: 'EN_PREPARACION' }).expect(200);
    const sinGuia = await adm.post(`/api/admin/pedidos/${codigo}/estado`).send({ estado: 'ENVIADO' });
    expect(sinGuia.body.codigo).toBe('GUIA_REQUERIDA');
    await adm.post(`/api/admin/pedidos/${codigo}/estado`).send({ estado: 'ENVIADO', guia: 'SERVI-998877' }).expect(200);
    const fin = await adm.post(`/api/admin/pedidos/${codigo}/estado`).send({ estado: 'ENTREGADO' }).expect(200);
    expect(fin.body.eventos.map((x: { a: string }) => x.a)).toEqual(['PENDIENTE_PAGO', 'PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO']);

    // El cliente ve la guía
    const visto = await agente.get(`/api/pedidos/${codigo}`).expect(200);
    expect(visto.body.guia).toBe('SERVI-998877');

    // Ya entregado no se puede cancelar
    expect((await adm.post(`/api/admin/pedidos/${codigo}/estado`).send({ estado: 'CANCELADO' })).status).toBe(409);
  });

  it('cancelar un pedido pagado desde admin devuelve el stock', async () => {
    const { agente } = await cliente(e);
    const v = await varianteDe(e, 'conjunto-de-lana-verde');
    const antes = await stock(e, v.id);
    const p = await agente
      .post('/api/pedidos')
      .set('Idempotency-Key', clave())
      .send({ lineas: [{ varianteId: v.id, cantidad: 1 }], metodoPago: 'NEQUI', direccion: DIRECCION })
      .expect(201);
    const adm = await admin(e);
    await adm.post(`/api/admin/pedidos/${p.body.codigo}/confirmar-pago`).send({}).expect(200);
    await adm.post(`/api/admin/pedidos/${p.body.codigo}/estado`).send({ estado: 'CANCELADO', nota: 'Cliente desistió' }).expect(200);
    expect(await stock(e, v.id)).toBe(antes);
  });

  it('el resumen y los listados reflejan la actividad', async () => {
    const adm = await admin(e);
    const r = await adm.get('/api/admin/resumen').expect(200);
    expect(r.body.ventas30Dias.total).toBeGreaterThan(0);
    expect(r.body.clientes).toBeGreaterThanOrEqual(2);
    expect(r.body.bajoStock.some((x: { slug: string }) => x.slug === 'guantes-de-lana-rojo')).toBe(true);

    const filtrados = await adm.get('/api/admin/pedidos?estado=ENTREGADO').expect(200);
    expect(filtrados.body.pedidos.every((p: { estado: string }) => p.estado === 'ENTREGADO')).toBe(true);
    const clientes = await adm.get('/api/admin/clientes').expect(200);
    expect(clientes.body.clientes[0]).toHaveProperty('gastado');
    expect(clientes.body.clientes[0]).not.toHaveProperty('hash');
  });

  it('ajustar stock queda auditado', async () => {
    const adm = await admin(e);
    const v = await varianteDe(e, 'guantes-de-lana-rojo');
    await adm.patch(`/api/admin/variantes/${v.id}/stock`).send({ stock: 7 }).expect(200);
    expect(await stock(e, v.id)).toBe(7);
    expect((await adm.patch(`/api/admin/variantes/${v.id}/stock`).send({ stock: -1 })).status).toBe(400);
    const aud = await adm.get('/api/admin/auditoria').expect(200);
    expect(aud.body.registros[0]).toMatchObject({ accion: 'STOCK_AJUSTADO', datos: { de: 0, a: 7 } });
  });
});
