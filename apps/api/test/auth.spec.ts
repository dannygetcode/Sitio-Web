import request from 'supertest';
import { ADMIN, cliente, crearEntorno, type Entorno } from './ayudantes';

describe('autenticación', () => {
  let e: Entorno;
  beforeAll(async () => (e = await crearEntorno()));
  afterAll(() => e.app.close());

  it('registra, abre sesión con cookie httpOnly y no expone el hash', async () => {
    const r = await e
      .http()
      .post('/api/auth/registro')
      .send({ email: 'Nueva@Prueba.co', nombre: 'Nueva', password: 'clave-segura-1' })
      .expect(201);
    expect(r.body).toEqual({ id: expect.any(Number), email: 'nueva@prueba.co', nombre: 'Nueva', rol: 'CLIENTE' });
    const cookie = String(r.headers['set-cookie']);
    expect(cookie).toMatch(/lanas_sesion=.+HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it('rechaza correo repetido sin importar mayúsculas', async () => {
    const r = await e.http().post('/api/auth/registro').send({ email: 'NUEVA@prueba.co', nombre: 'Otra', password: 'clave-segura-1' });
    expect(r.status).toBe(409);
    expect(r.body.codigo).toBe('EMAIL_EN_USO');
  });

  it('valida los datos de entrada y rechaza campos extra (no se puede auto-asignar ADMIN)', async () => {
    const corta = await e.http().post('/api/auth/registro').send({ email: 'x@prueba.co', nombre: 'X', password: '123' });
    expect(corta.status).toBe(400);
    expect(corta.body.codigo).toBe('DATOS_INVALIDOS');
    const extra = await e.http().post('/api/auth/registro').send({ email: 'y@prueba.co', nombre: 'Yo', password: 'clave-segura-1', rol: 'ADMIN' });
    expect(extra.status).toBe(400);
  });

  it('mismo mensaje para correo inexistente y contraseña incorrecta', async () => {
    const a = await e.http().post('/api/auth/login').send({ email: 'nadie@prueba.co', password: 'lo-que-sea-1' });
    const b = await e.http().post('/api/auth/login').send({ email: ADMIN.email, password: 'incorrecta-1' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });

  it('logout invalida el token aunque el navegador lo conserve', async () => {
    const { agente } = await cliente(e);
    const yo = await agente.get('/api/auth/yo').expect(200);
    expect(yo.body.rol).toBe('CLIENTE');

    // Guardamos la cookie antes de cerrar sesión y la reusamos después.
    const login = await e.http().post('/api/auth/login').send(ADMIN).expect(200);
    const cookie = login.headers['set-cookie'] as unknown as string[];
    await e.http().post('/api/auth/logout').set('Cookie', cookie).expect(204);
    const despues = await e.http().get('/api/auth/yo').set('Cookie', cookie);
    expect(despues.status).toBe(401);
  });

  it('sin cookie o con token alterado responde 401', async () => {
    expect((await e.http().get('/api/auth/yo')).status).toBe(401);
    const r = await e.http().get('/api/auth/yo').set('Cookie', 'lanas_sesion=eyJhbGciOiJIUzI1NiJ9.e30.firma');
    expect(r.status).toBe(401);
    expect(r.body.codigo).toBe('NO_AUTENTICADO');
  });
});

describe('límite de intentos de inicio de sesión', () => {
  let e: Entorno;
  beforeAll(async () => (e = await crearEntorno({ LIMITAR_PETICIONES: 'true' })));
  afterAll(() => e.app.close());

  it('el sexto intento en un minuto responde 429', async () => {
    const intentos = [];
    for (let i = 0; i < 6; i++) {
      intentos.push((await request(e.app.getHttpServer()).post('/api/auth/login').send({ email: 'a@prueba.co', password: 'x-x-x-x-1' })).status);
    }
    expect(intentos.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(intentos[5]).toBe(429);
  });
});
