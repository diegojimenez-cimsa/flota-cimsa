import { describe, expect, it } from 'vitest';
import { leerCotizacion, traerDolarBNA } from './dolar';

describe('cotización Banco Nación', () => {
  it('lee venta, compra y la fecha en hora de Argentina', () => {
    expect(leerCotizacion({ compra: 1605, venta: 1655, fechaActualizacion: '2026-12-14T14:05:00.000Z' }))
      .toEqual({ venta: 1655, compra: 1605, fecha: '2026-12-14', hora: '11:05' });
    // pasada la medianoche UTC sigue siendo el día anterior en Argentina
    expect(leerCotizacion({ venta: 1700, fechaActualizacion: '2026-12-15T01:30:00Z' })?.fecha).toBe('2026-12-14');
  });
  it('descarta respuestas sin venta válida', () => {
    expect(leerCotizacion({ venta: 0 })).toBeNull();
    expect(leerCotizacion(null)).toBeNull();
    expect(leerCotizacion({ venta: 'abc' })).toBeNull();
  });
  it('avisa si la API falla', async () => {
    const mal = (async () => new Response('x', { status: 503 })) as typeof fetch;
    await expect(traerDolarBNA(mal)).rejects.toThrow('503');
    const ok = (async () => new Response(JSON.stringify({ venta: 1655, compra: 1605, fechaActualizacion: '2026-12-14T14:05:00Z' }))) as typeof fetch;
    await expect(traerDolarBNA(ok)).resolves.toMatchObject({ venta: 1655 });
  });
});
