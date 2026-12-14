/**
 * Resultados esperados tomados de la planilla «600 - COTIZADOR SERVICIOS DE LOGISTICA.xlsx»
 * (valores calculados por Excel) y de los viajes de noviembre 2026 cargados a mano.
 */
import { describe, expect, it } from 'vitest';
import fx from './__fixtures__/cotizador.json';
import { cotizarViaje, jornal, precioKm, tipoDia, type EntradaViaje, type Parametros, type VehTarifa } from './cotizador';

const P = fx.parametros as Parametros;
const V = fx.vehiculos as VehTarifa[];
const veh = (n: string) => V.find((v) => v.nombre === n)!;
const base: EntradaViaje = {
  km: 42, cliente: 'interno', dia: 'normal', dia2: 'sabado', estadia: false, regresoConCarga: true,
  ayudante: false, horasHidro: 1, diasChofer: 0, peajesExtra: 0,
};
const total = (n: string, e: Partial<EntradaViaje> = {}) => cotizarViaje({ ...base, ...e }, veh(n), V, P).total;

describe('costo por km (hoja INFORMACIÓN SOPORTE)', () => {
  it('jornal del chofer', () => expect(jornal(P)).toBeCloseTo(153927.18, 2));
  it.each([
    ['Mercedes Benz Chasis', 1553.414592],
    ['Mercedes Benz Semi +14m', 2151.71199],
    ['Mercedes Benz Semi +HidroGrúa', 2151.71199],
    ['Pick Up', 1142.384592],
    ['Iveco', 1200.649548],
  ])('%s', (n, esperado) => expect(precioKm(veh(n), V, P)).toBeCloseTo(esperado, 5));
});

describe('precio del viaje (hoja COTIZADOR, «mismo viaje con cada vehículo»)', () => {
  // 42 km, interno, día normal, vuelve con carga
  it.each([
    ['Mercedes Benz Chasis', 140666],
    ['Mercedes Benz Semi +14m', 187334],
    ['Mercedes Benz Semi +HidroGrúa', 587334],
    ['Pick Up', 108606],
    ['Iveco', 113151],
    ['Solo chofer', 184713],
  ])('%s', (n, esperado) => expect(total(n)).toBe(esperado));

  it('desglose del Semi: transporte + peajes', () => {
    const c = cotizarViaje(base, veh('Mercedes Benz Semi +14m'), V, P);
    expect(c.kmFacturables).toBe(65);
    expect(c.items.find((x) => x[0] === 'Transporte')![1]).toBe(167834);
    expect(c.items.find((x) => x[0] === 'Peajes incluidos')![1]).toBe(19500);
  });
});

describe('tarifario general (vuelta sin carga)', () => {
  const sin = { regresoConCarga: false };
  it.each([
    ['Mercedes Benz Chasis', 100, 247478, 346469],
    ['Mercedes Benz Semi +14m', 300, 993719, 1391207],
    ['Pick Up', 700, 1329537, 1861352],
    ['Iveco', 300, 594273, 831982],
  ])('%s a %i km (interno / externo)', (n, km, interno, externo) => {
    expect(total(n, { ...sin, km })).toBe(interno);
    expect(total(n, { ...sin, km, cliente: 'externo' })).toBe(externo);
  });
  it('Semi + hidro con horas mínimas', () => {
    expect(total('Mercedes Benz Semi +HidroGrúa', { ...sin, km: 100 })).toBe(731240);
    expect(total('Mercedes Benz Semi +HidroGrúa', { ...sin, km: 100, cliente: 'externo' })).toBe(1213736);
  });
  it('Solo chofer por tipo de día', () => {
    expect(total('Solo chofer', { dia: 'sabado' })).toBe(261677);
    expect(total('Solo chofer', { dia: 'domingo' })).toBe(338640);
    expect(total('Solo chofer', { cliente: 'externo' })).toBe(258598);
  });
});

describe('viajes de noviembre 2026 cargados a mano', () => {
  it('Chasis 57 km, vuelve vacío → mínimo de 65 km', () => expect(total('Mercedes Benz Chasis', { km: 57, regresoConCarga: false })).toBe(160861));
  it('Chasis 300 km, vuelve vacío, domingo o feriado', () =>
    expect(total('Mercedes Benz Chasis', { km: 300, regresoConCarga: false, dia: 'domingo' })).toBe(896361));
  it('Semi + hidro 27,5 km, vuelve con carga', () => expect(total('Mercedes Benz Semi +HidroGrúa', { km: 27.5 })).toBe(587334));
});

describe('adicionales', () => {
  it('estadía suma el día 2 y duplica el ayudante', () => {
    const c = cotizarViaje({ ...base, estadia: true, dia2: 'sabado', ayudante: true }, veh('Iveco'), V, P);
    expect(c.dias).toBe(2);
    expect(c.items.find((x) => x[0].startsWith('Día 2'))![1]).toBe(Math.round(jornal(P) * 1.5));
    expect(c.items.find((x) => x[0] === 'Ayudante')![1]).toBe(120000);
    expect(c.total).toBe(113151 + Math.round(jornal(P) * 1.5) + 120000);
  });
  it('hidro-grúa en sábado: 10 h mínimas a la hora de sábado', () => {
    const c = cotizarViaje({ ...base, dia: 'sabado' }, veh('Mercedes Benz Semi +HidroGrúa'), V, P);
    expect(c.items.find((x) => x[0] === 'Hidro-grúa')![1]).toBe(1300000);
  });
  it('peajes extra se suman tal cual', () => expect(total('Iveco', { peajesExtra: 5000 })).toBe(118151));
});

describe('tipo de día según la fecha', () => {
  it('detecta fin de semana y feriados', () => {
    expect(tipoDia('2026-12-12')).toBe('sabado');
    expect(tipoDia('2026-12-13')).toBe('domingo');
    expect(tipoDia('2026-12-11')).toBe('normal');
    expect(tipoDia('2026-12-08', fx.feriados)).toBe('domingo');
    expect(tipoDia('')).toBe('normal');
  });
});
