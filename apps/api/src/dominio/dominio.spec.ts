import { ErrorDominio } from './errores';
import { cancelablePorCliente, devuelveStock, estadoInicial, exigirTransicion, puedeCambiar } from './estados';
import { calcularTotales, generarCodigo, normalizarLineas } from './totales';

const ENVIO = { tarifa: 12000, gratisDesde: 150000 };

describe('máquina de estados del pedido', () => {
  it.each([
    ['PENDIENTE_PAGO', 'PAGADO'],
    ['PENDIENTE_PAGO', 'CANCELADO'],
    ['PAGADO', 'EN_PREPARACION'],
    ['EN_PREPARACION', 'ENVIADO'],
    ['ENVIADO', 'ENTREGADO'],
  ] as const)('permite %s → %s', (de, a) => expect(puedeCambiar(de, a)).toBe(true));

  it.each([
    ['PENDIENTE_PAGO', 'ENVIADO'],
    ['ENVIADO', 'CANCELADO'],
    ['ENTREGADO', 'CANCELADO'],
    ['CANCELADO', 'PAGADO'],
    ['PAGADO', 'PENDIENTE_PAGO'],
  ] as const)('rechaza %s → %s con 409', (de, a) => {
    expect(puedeCambiar(de, a)).toBe(false);
    expect(() => exigirTransicion(de, a)).toThrow(expect.objectContaining({ estado: 409, codigo: 'TRANSICION_INVALIDA' }));
  });

  it('devuelve stock solo al cancelar antes del despacho', () => {
    expect(devuelveStock('PENDIENTE_PAGO', 'CANCELADO')).toBe(true);
    expect(devuelveStock('EN_PREPARACION', 'CANCELADO')).toBe(true);
    expect(devuelveStock('PAGADO', 'EN_PREPARACION')).toBe(false);
  });

  it('contra entrega empieza en preparación; transferencias esperan pago', () => {
    expect(estadoInicial('CONTRA_ENTREGA')).toBe('EN_PREPARACION');
    expect(estadoInicial('NEQUI')).toBe('PENDIENTE_PAGO');
  });

  it('el cliente solo cancela pedidos sin pagar', () => {
    expect(cancelablePorCliente('PENDIENTE_PAGO')).toBe(true);
    expect(cancelablePorCliente('PAGADO')).toBe(false);
  });
});

describe('totales', () => {
  it('cobra envío por debajo del umbral', () => {
    expect(calcularTotales([{ precio: 75900, cantidad: 1 }], ENVIO)).toEqual({
      subtotal: 75900,
      envio: 12000,
      total: 87900,
      faltaParaEnvioGratis: 74100,
    });
  });

  it('envío gratis desde el umbral exacto', () => {
    expect(calcularTotales([{ precio: 75000, cantidad: 2 }], ENVIO)).toMatchObject({ envio: 0, total: 150000, faltaParaEnvioGratis: 0 });
  });

  it('carrito vacío no cobra envío', () => {
    expect(calcularTotales([], ENVIO).total).toBe(0);
  });
});

describe('normalizarLineas', () => {
  it('une variantes repetidas', () => {
    expect(normalizarLineas([{ varianteId: 1, cantidad: 2 }, { varianteId: 1, cantidad: 3 }])).toEqual([{ varianteId: 1, cantidad: 5 }]);
  });

  it.each([
    [[], 'CARRITO_VACIO'],
    [[{ varianteId: 1, cantidad: 0 }], 'CANTIDAD_INVALIDA'],
    [[{ varianteId: 1, cantidad: 1.5 }], 'CANTIDAD_INVALIDA'],
    [[{ varianteId: 1, cantidad: 6 }, { varianteId: 1, cantidad: 5 }], 'CANTIDAD_EXCEDIDA'],
    [Array.from({ length: 21 }, (_, i) => ({ varianteId: i + 1, cantidad: 1 })), 'DEMASIADAS_LINEAS'],
  ])('rechaza %j con %s', (lineas, codigo) => {
    try {
      normalizarLineas(lineas);
      fail('debía fallar');
    } catch (e) {
      expect(e).toBeInstanceOf(ErrorDominio);
      expect((e as ErrorDominio).codigo).toBe(codigo);
    }
  });
});

describe('generarCodigo', () => {
  it('tiene formato LS-AAMMDD-XXXXXX sin caracteres ambiguos', () => {
    const c = generarCodigo(new Date('2026-11-28T12:00:00Z'));
    expect(c).toMatch(/^LS-261128-[A-HJ-NP-Z2-9]{6}$/);
  });
});
