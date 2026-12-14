import { describe, expect, it } from 'vitest';
import { calcularImputacion } from './imputacion';
import nov from './__fixtures__/noviembre-2026.json';
import type { Entrega, Vehiculo, ViajeCamion } from './types';

const base = {
  vehiculos: nov.vehiculos as Vehiculo[],
  entregas: nov.entregas as Entrega[],
  viajes: nov.viajes as ViajeCamion[],
};

describe('imputación de noviembre 2026 (datos reales de la planilla)', () => {
  const R = calcularImputacion({ ...base, ym: '2026-11', hoy: '2026-12-10', dolarMes: 1630 });

  it('camionetas y autos dan lo mismo que la planilla (sin las filas arrastradas)', () => {
    expect(R.tCam).toBeCloseTo(47155636.98, 1);
  });
  it('camiones: suma de los 9 viajes', () => {
    expect(R.trips).toHaveLength(9);
    expect(R.tVia).toBe(3191295);
  });
  it('total y resumen por CC suman lo mismo', () => {
    expect(R.total).toBeCloseTo(R.tCam + R.tVia, 6);
    expect(R.res.reduce((t, o) => t + o.imp, 0)).toBeCloseTo(R.total, 4);
  });
  it('usa el dólar fijado del mes antes que el general', () => {
    const G = calcularImputacion({ ...base, ym: '2026-11', hoy: '2026-12-10', dolarMes: 1630, dolarVenta: 1500 });
    expect(G.rate).toBe(1630);
    expect(G.fixed).toBe(true);
  });
});

describe('reglas del cálculo', () => {
  const v: Vehiculo = { id: 'v1', patente: 'AAA111', movil: 1, valorUSD: 3000 };
  const calc = (e: Partial<Entrega>, hoy = '2027-01-15') =>
    calcularImputacion({ ym: '2026-12', hoy, vehiculos: [v], viajes: [], entregas: [{ id: 'e', vehiculo: 'v1', fecha: '2026-12-01', ...e }], dolarMes: 1000 });

  it('cuenta los días inclusive: del 1 al 4 son 4 días', () => {
    const R = calc({ fecha: '2026-12-01', fechaDev: '2026-12-04' });
    expect(R.rows[0].dias).toBe(4);
    expect(R.tCam).toBeCloseTo(((3000 * 1000 * 0.67) / 22) * 4, 6);
  });
  it('tope: nunca más que el alquiler mensual', () => {
    const R = calc({ fecha: '2026-11-20', fechaDev: '2027-01-10' });
    expect(R.rows[0].dias).toBe(31);
    expect(R.tCam).toBeCloseTo(3000 * 1000 * 0.67, 6);
  });
  it('una entrega que viene del mes anterior se corta el día 1', () => {
    const R = calc({ fecha: '2026-11-25', fechaDev: '2026-12-02' });
    expect(R.rows[0].a).toBe('2026-12-01');
    expect(R.rows[0].dias).toBe(2);
  });
  it('mes en curso: sin devolución cuenta hasta hoy', () => {
    const R = calc({ fecha: '2026-12-01' }, '2026-12-10');
    expect(R.rows[0].curso).toBe(true);
    expect(R.rows[0].dias).toBe(10);
  });
  it('unidades sin valor US$ no se imputan por día', () => {
    const R = calcularImputacion({
      ym: '2026-12', hoy: '2026-12-31', viajes: [], dolarMes: 1000,
      vehiculos: [{ id: 'c', patente: 'CAM1' }],
      entregas: [{ id: 'e', vehiculo: 'c', fecha: '2026-12-01' }],
    });
    expect(R.rows).toHaveLength(0);
    expect(R.sinUSD).toEqual(['CAM1']);
  });
});
